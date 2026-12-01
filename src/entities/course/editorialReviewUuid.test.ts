import { beforeEach, describe, expect, it, vi } from 'vitest';
import { postgresUuidSchema } from '@/shared/api/supabase/postgresUuid';
import { ifesEditorialIssueSchema } from './ifesEditorialReview.schema';
import { listSchoolReviewCourses, listSchoolReviewQueue, recordSchoolReview } from './schoolEditorialReview.api';

const { rpc, from, select, eq, inFilter } = vi.hoisted(() => ({
  rpc: vi.fn(), from: vi.fn(), select: vi.fn(), eq: vi.fn(), inFilter: vi.fn(),
}));
vi.mock('@/shared/api/supabase/supabaseClient', () => ({ supabase: { rpc, from } }));

// Canonical database values intentionally lack RFC version/variant bits.
const courseId = '12345678-1234-f123-4123-123456789abc';
const moduleId = 'abcdef01-2345-a678-5678-90abcdef1234';
const standardId = '00000000-0000-4000-8000-000000000001';
const course = {
  id: courseId, title: 'Ensino Secundário', slug: 'ensino-secundario-portugal',
  code: 'FACODI-ESCOLA-PT', status: 'draft', published: false,
  metadata: { batch: 'facodi_escola_pt_br_v1', country: 'PT' },
};
const issue = {
  issue_key: 'ifes-admin26:module:fixture', issue_kind: 'study_module', priority: 1,
  target_object_id: moduleId, item_title: 'Fixture', school_year: 1,
  verification_scope: null, description: null, latest_editorial_decision: null,
  latest_editorial_note: null, last_reviewed_at: null, teacher_approved: false,
};
const item = {
  course_id: courseId, module_id: moduleId, module_slug: 'fixture', item_title: 'Funções',
  school_years: [10], content_fingerprint: 'a'.repeat(64),
  review_content: { title: 'Funções', description: null, language: 'pt', objectives: ['Objetivo'],
    concept_note: 'Teoria', activity_prompt: 'Atividade', suggested_deliverable: 'Entrega',
    self_review_criteria: 'Critérios', worked_solution: 'Resolução', formative_quiz: null },
  latest_editorial_decision: null, latest_editorial_note: null, last_reviewed_at: null,
};
beforeEach(() => {
  vi.resetAllMocks();
  from.mockReturnValue({ select });
  select.mockReturnValue({ eq });
  eq.mockReturnValue({ in: inFilter });
  inFilter.mockResolvedValue({ data: [course], error: null });
});

describe('editorial PostgreSQL UUID compatibility', () => {
  it('accepts canonical database IDs without rewriting and rejects malformed values', () => {
    for (const id of [courseId, moduleId, standardId, moduleId.toUpperCase()]) {
      expect(postgresUuidSchema.parse(id)).toBe(id);
    }
    for (const id of ['', 'not-a-uuid', moduleId + 'x', moduleId.replace(/-/g, ''), moduleId.replace('a678','g678'), null, 123]) {
      expect(postgresUuidSchema.safeParse(id).success).toBe(false);
    }
  });
  it('parses the complete Ifes queue with mixed UUID styles', () => {
    const rows = [issue, { ...issue, target_object_id: standardId }];
    expect(ifesEditorialIssueSchema.array().parse(rows)).toEqual(rows);
    expect(ifesEditorialIssueSchema.array().safeParse([issue, { ...issue, target_object_id: 'broken' }]).success).toBe(false);
  });
  it('loads school courses and queues with deterministic IDs and preserves the exact RPC review scope', async () => {
    expect(await listSchoolReviewCourses()).toEqual([course]);
    rpc.mockResolvedValueOnce({ data: [item], error: null });
    const [target] = await listSchoolReviewQueue(courseId);
    expect(target.module_id).toBe(moduleId);
    rpc.mockResolvedValueOnce({ data: standardId, error: null });
    expect(await recordSchoolReview(target, 'revision_required', 'Synthetic review note')).toBe(standardId);
    expect(rpc).toHaveBeenLastCalledWith('record_editor_school_review_v1', {
      p_course_id: courseId, p_module_slug: item.module_slug,
      p_expected_fingerprint: item.content_fingerprint, p_decision: 'revision_required',
      p_review_note: 'Synthetic review note',
    });
  });
  it('keeps queue membership, fingerprint and duplicate validation strict', async () => {
    for (const rows of [[{ ...item, course_id: standardId }], [item, item],
      [{ ...item, module_id: 'broken' }], [{ ...item, content_fingerprint: 'wrong' }]]) {
      rpc.mockResolvedValueOnce({ data: rows, error: null });
      await expect(listSchoolReviewQueue(courseId)).rejects.toThrow();
    }
  });
});
