import { z } from 'zod';
import { postgresUuidSchema } from '@/shared/api/supabase/postgresUuid';
import { supabase } from '@/shared/api/supabase/supabaseClient';
import { getSupabaseErrorMessage } from '@/shared/api/supabase/supabaseErrors';

const courseSchema = z.object({
  id: postgresUuidSchema, title: z.string(), slug: z.string(), code: z.string(),
  status: z.string(), published: z.boolean(),
  metadata: z.object({ batch: z.literal('facodi_escola_pt_br_v1'), country: z.enum(['PT','BR']) }),
});
const decisionSchema = z.enum(['editorial_verified','revision_required','not_suitable']);
export type SchoolReviewDecision = z.infer<typeof decisionSchema>;
const nonblank = z.string().trim().min(1);
const referenceReview = z.object({
  citation: z.string().nullable().optional(), license: z.string().nullable().optional(),
  license_verified: z.boolean().nullable().optional(), license_scope_note: z.string().nullable().optional(),
}).nullable().optional();
const sourceFirstCase = z.object({
  source_id: postgresUuidSchema, source_title: nonblank,
  source_url: z.string().url().refine(value => value.startsWith('https://')),
  citation: nonblank, rights_note: nonblank, license: z.string().nullable(), license_verified: z.boolean(),
  locator: nonblank, curriculum_summary: z.array(nonblank).min(1),
  units: z.array(z.object({ slug: nonblank, year: z.number().int() })).min(1),
  rubric: z.array(z.tuple([nonblank, z.number().int().min(1).max(100), nonblank])).length(4)
    .refine(rows => rows.reduce((total,row) => total + row[1],0) === 100),
  module_reference_review: referenceReview,
});
const reviewContent = z.object({
  title: z.string(), description: z.string().nullable(), language: z.string().nullable(),
  objectives: z.array(z.string()), concept_note: z.string(), activity_prompt: z.string(),
  suggested_deliverable: z.string(), self_review_criteria: z.string(), worked_solution: z.string(),
  formative_quiz: z.unknown(), source_first_case: sourceFirstCase.optional(),
});
const queueSchema = z.object({
  course_id: postgresUuidSchema, module_id: postgresUuidSchema, module_slug: z.string(),
  item_title: z.string(), school_years: z.array(z.number().int()), content_fingerprint: z.string().regex(/^[a-f0-9]{64}$/),
  review_content: reviewContent, latest_editorial_decision: decisionSchema.nullable(),
  latest_editorial_note: z.string().nullable(), last_reviewed_at: z.string().nullable(),
});
export type SchoolReviewCourse = z.infer<typeof courseSchema>;
export type SchoolReviewItem = z.infer<typeof queueSchema>;

export async function listSchoolReviewCourses() {
  const { data, error } = await supabase.from('courses').select('id,title,slug,code,status,published,metadata')
    .eq('school','FACODI Escola').in('slug',['ensino-secundario-portugal','ensino-medio-brasil']);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return courseSchema.array().parse(data ?? []).filter(c =>
    ((c.slug === 'ensino-secundario-portugal' && c.code === 'FACODI-ESCOLA-PT' && c.metadata.country === 'PT') ||
    (c.slug === 'ensino-medio-brasil' && c.code === 'FACODI-ESCOLA-BR' && c.metadata.country === 'BR')) &&
    ((c.status === 'draft' && !c.published) || (c.status === 'active' && c.published))
  ).sort((a,b) => b.metadata.country.localeCompare(a.metadata.country));
}

// Responses are validated with zod; the backend remains the authorization boundary.
async function schoolRpc(name: string, args: Record<string, unknown>) {
  const client = supabase as unknown as { rpc: (method: string, params: Record<string, unknown>) =>
    Promise<{ data: unknown; error: { message: string } | null }> };
  const { data, error } = await client.rpc(name, args);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return data;
}

export async function listSchoolReviewQueue(courseId: string) {
  const rows = queueSchema.array().parse(await schoolRpc('list_editor_school_review_queue_v1',{ p_course_id: courseId }));
  if (rows.some(row => row.course_id !== courseId) || new Set(rows.map(row => row.module_id)).size !== rows.length) {
    throw new Error('Invalid school review queue response');
  }
  return rows;
}

export async function recordSchoolReview(item: SchoolReviewItem, decision: SchoolReviewDecision, note: string) {
  const trimmed = z.string().trim().min(8).max(2000).parse(note);
  return postgresUuidSchema.parse(await schoolRpc('record_editor_school_review_v1',{
    p_course_id: item.course_id, p_module_slug: item.module_slug, p_expected_fingerprint: item.content_fingerprint,
    p_decision: decisionSchema.parse(decision), p_review_note: trimmed,
  }));
}
