import { z } from 'zod';
import type { Json } from '@/integrations/supabase/types';
import { supabase } from '@/shared/api/supabase/supabaseClient';
import { getSupabaseErrorMessage } from '@/shared/api/supabase/supabaseErrors';

export const PATH_REVIEW_CHECKS = ['order_checked', 'activities_checked', 'scope_checked', 'independent_review_attested'] as const;
type PathReview = Record<typeof PATH_REVIEW_CHECKS[number], boolean>;
const memberSchema = z.object({
  relation_id: z.string(), position: z.number().int().nullable(), title: z.string(),
  source_url: z.string().nullable(), activity: z.string().nullable(), ready: z.boolean(),
});
const pathSchema = z.object({
  id: z.string(), slug: z.string(), title: z.string(), description: z.string().nullable(),
  objectives: z.array(z.string()),
  design: z.object({ suggested_activity: z.string().optional(), self_assessment_criteria: z.string().optional() }).nullable(),
  status: z.string(), published: z.boolean(), eligible: z.boolean(), updated_at: z.string(),
  members: z.array(memberSchema),
});
export type CulturalPathReview = z.infer<typeof pathSchema> & { snapshot: Json };
export type CulturalPathDecision = {
  pathId: string; snapshot: Json; note: string;
} & ({ action: 'publish'; review: PathReview } | { action: 'withdraw'; confirm: boolean });

export async function listCulturalPathReview(signal?: AbortSignal): Promise<CulturalPathReview[]> {
  const { data, error } = await supabase.rpc('list_cultural_path_review_v1').abortSignal(signal);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  if (!Array.isArray(data)) throw new Error('Invalid cultural path review queue');
  return data.map(snapshot => ({ ...pathSchema.parse(snapshot), snapshot }));
}

/** Retain the exact raw snapshot, including PostgreSQL timestamps and every member revision. */
export async function decideCulturalPath(decision: CulturalPathDecision): Promise<string> {
  const args = { p_path: decision.pathId, p_expected_snapshot: decision.snapshot, p_note: decision.note.trim() };
  const { data, error } = decision.action === 'publish'
    ? await supabase.rpc('release_reviewed_cultural_path_v1', { ...args, p_review: decision.review })
    : await supabase.rpc('withdraw_reviewed_cultural_path_v1', { ...args, p_confirm: decision.confirm });
  if (error) throw new Error(getSupabaseErrorMessage(error));
  if (!data) throw new Error('culture_path_receipt_missing');
  return data;
}
