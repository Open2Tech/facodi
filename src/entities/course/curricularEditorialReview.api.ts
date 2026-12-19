import { z } from 'zod';
import { postgresUuidSchema } from '@/shared/api/supabase/postgresUuid';
import { supabase } from '@/shared/api/supabase/supabaseClient';
import { getSupabaseErrorMessage } from '@/shared/api/supabase/supabaseErrors';

const decisionSchema = z.enum(['revision_required', 'editorial_verified', 'not_suitable']);
export type CurricularReviewDecision = z.infer<typeof decisionSchema>;
const metadata = z.record(z.string(), z.unknown());
const object = z.object({
  id: postgresUuidSchema, title: z.string(), slug: z.string(),
  description: z.string().nullable(), objectives: z.unknown(),
  source_url: z.string().nullable(), metadata,
}).passthrough();
const relation = z.object({
  id: postgresUuidSchema, parent_object_id: postgresUuidSchema, child_object_id: postgresUuidSchema, metadata,
}).passthrough();
const content = z.object({
  course: z.object({ id: postgresUuidSchema, title: z.string(), code: z.string().nullable(), plan_url: z.string().nullable(), source_url: z.string().nullable() }).passthrough(),
  unit: z.object({ id: postgresUuidSchema, course_id: postgresUuidSchema, learning_object_id: postgresUuidSchema, title: z.string(), code: z.string().nullable(), plan_url: z.string().nullable(), source_url: z.string().nullable() }).passthrough(),
  relation, module: object, direct_sources: z.array(z.object({ relation, object })),
});
const itemSchema = z.object({
  course_id: postgresUuidSchema, relation_id: postgresUuidSchema, unit_id: postgresUuidSchema,
  unit_title: z.string(), module_id: postgresUuidSchema, module_slug: z.string(),
  item_title: z.string(), module_position: z.number().int().nullable(), issue_key: z.string(),
  content_fingerprint: z.string().regex(/^[a-f0-9]{64}$/), review_content: content,
  reviewer_eligible: z.boolean(), latest_editorial_decision: decisionSchema.nullable(),
  latest_editorial_note: z.string().nullable(), last_reviewed_at: z.string().nullable(),
  review_is_current: z.boolean(),
});
export type CurricularReviewItem = z.infer<typeof itemSchema>;

export function parseCurricularReviewQueue(data: unknown, courseId: string) {
  const rows = itemSchema.array().parse(data);
  const seen = new Set<string>();
  for (const row of rows) {
    const { course, unit, relation, module, direct_sources } = row.review_content;
    if (row.course_id !== courseId || course.id !== courseId || unit.course_id !== courseId ||
      unit.id !== row.unit_id || relation.id !== row.relation_id ||
      relation.parent_object_id !== unit.learning_object_id || relation.child_object_id !== row.module_id ||
      module.id !== row.module_id || module.slug !== row.module_slug ||
      row.issue_key !== 'curricular-v1:relation:' + relation.id || seen.has(relation.id) ||
      direct_sources.some(source => source.relation.parent_object_id !== module.id || source.relation.child_object_id !== source.object.id)) {
      throw new Error('Invalid curricular review queue response');
    }
    seen.add(relation.id);
  }
  return rows;
}

export async function listCurricularReviewQueue(courseId: string, signal?: AbortSignal) {
  const { data, error } = await supabase.rpc('list_editor_curricular_review_queue_v1', {
    p_course_id: postgresUuidSchema.parse(courseId),
  }).abortSignal(signal);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return parseCurricularReviewQueue(data ?? [], courseId);
}

export async function recordCurricularReview(item: CurricularReviewItem, decision: CurricularReviewDecision, note: string) {
  if (!item.reviewer_eligible) throw new Error('Independent editorial review is required');
  const { data, error } = await supabase.rpc('record_editor_curricular_review_v1', {
    p_course_id: item.course_id,
    p_relation_id: item.relation_id,
    p_expected_fingerprint: item.content_fingerprint,
    p_decision: decisionSchema.parse(decision),
    p_review_note: z.string().trim().min(8).max(2000).parse(note),
  });
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return postgresUuidSchema.parse(data);
}
