import { z } from 'zod';
import { postgresUuidSchema } from '@/shared/api/supabase/postgresUuid';

export const ifesEditorialIssueSchema = z.object({
  issue_key: z.string(),
  issue_kind: z.string(),
  priority: z.number(),
  target_object_id: postgresUuidSchema,
  item_title: z.string(),
  school_year: z.number().nullable(),
  verification_scope: z.string().nullable(),
  description: z.string().nullable(),
  latest_editorial_decision: z.string().nullable(),
  latest_editorial_note: z.string().nullable(),
  last_reviewed_at: z.string().nullable(),
  teacher_approved: z.boolean(),
});

export const ifesCourseQualitySchema = z.object({
  course_code: z.string(),
  curriculum_units: z.number(),
  editorial_reviews_pending: z.number(),
  recorded_editorial_decisions: z.number(),
  source_pages_recheck: z.number(),
  curricular_discrepancies_open: z.number(),
});

export const ifesReviewDecisions = ['editorial_verified', 'revision_required', 'not_suitable'] as const;
export type IfesEditorialIssue = z.infer<typeof ifesEditorialIssueSchema>;
export type IfesReviewDecision = typeof ifesReviewDecisions[number];
