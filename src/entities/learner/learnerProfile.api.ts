import { supabase } from '@/shared/api/supabase/supabaseClient';
import { getSupabaseErrorMessage } from '@/shared/api/supabase/supabaseErrors';
import type { Database } from '@/integrations/supabase/types';
import { assertLearnerProfileCollectionEnabled, blankLearnerProfile, learnerProfileSchema, LEARNER_IMPACT_NOTICE_VERSION, type LearnerProfileValues } from './learnerProfile';

type Row = Database['facodi']['Tables']['learner_profiles']['Row'];
const FIELDS = 'user_id,learning_context,primary_goal,institution_type,impact_opt_in,impact_notice_version,adult_attested,age_band,region_group,education_level,employment_status,digital_confidence,updated_at';
type Profile = Pick<Row, 'user_id' | 'learning_context' | 'primary_goal' | 'institution_type' | 'impact_opt_in' | 'impact_notice_version' | 'adult_attested' | 'age_band' | 'region_group' | 'education_level' | 'employment_status' | 'digital_confidence' | 'updated_at'>;

export function toLearnerProfileValues(row: Profile | null): LearnerProfileValues {
  if (!row) return { ...blankLearnerProfile };
  const currentNotice = row.impact_opt_in && row.impact_notice_version === LEARNER_IMPACT_NOTICE_VERSION;
  const values = learnerProfileSchema.safeParse({
    learning_context: row.learning_context ?? '', primary_goal: row.primary_goal ?? '', institution_type: row.institution_type ?? '',
    impact_opt_in: currentNotice, adult_attested: currentNotice && row.adult_attested,
    age_band: currentNotice ? row.age_band ?? '' : '', region_group: currentNotice ? row.region_group ?? '' : '',
    education_level: currentNotice ? row.education_level ?? '' : '', employment_status: currentNotice ? row.employment_status ?? '' : '',
    digital_confidence: currentNotice && row.digital_confidence !== null ? String(row.digital_confidence) : '',
  });
  return values.success ? values.data : { ...blankLearnerProfile };
}

export async function getLearnerProfile(userId: string, signal?: AbortSignal): Promise<Profile | null> {
  const { data, error } = await supabase.from('learner_profiles').select(FIELDS).eq('user_id', userId).abortSignal(signal).maybeSingle();
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return data;
}

export async function saveLearnerProfile(userId: string, rawValues: LearnerProfileValues): Promise<Profile> {
  assertLearnerProfileCollectionEnabled();
  const v = learnerProfileSchema.parse(rawValues);
  const patch = {
    learning_context: v.learning_context || null, primary_goal: v.primary_goal || null, institution_type: v.institution_type || null,
    impact_opt_in: v.impact_opt_in, impact_notice_version: v.impact_opt_in ? LEARNER_IMPACT_NOTICE_VERSION : null,
    adult_attested: v.impact_opt_in && v.adult_attested,
    age_band: v.impact_opt_in ? v.age_band || null : null, region_group: v.impact_opt_in ? v.region_group || null : null,
    education_level: v.impact_opt_in ? v.education_level || null : null, employment_status: v.impact_opt_in ? v.employment_status || null : null,
    digital_confidence: v.impact_opt_in && v.digital_confidence ? Number(v.digital_confidence) : null,
  };
  // Owner ID is immutable; UPDATE and INSERT have different column grants.
  const updated = await supabase.from('learner_profiles').update(patch).eq('user_id', userId).select(FIELDS).maybeSingle();
  if (updated.error) throw new Error(getSupabaseErrorMessage(updated.error));
  if (updated.data) return updated.data;
  const inserted = await supabase.from('learner_profiles').insert({ ...patch, user_id: userId }).select(FIELDS).single();
  if (inserted.error) throw new Error(getSupabaseErrorMessage(inserted.error));
  return inserted.data;
}

/** Withdrawal is always available, even while new collection is paused. Never inserts a row. */
export async function withdrawLearnerImpact(userId: string): Promise<Profile> {
  const { data, error } = await supabase.from('learner_profiles').update({ impact_opt_in: false }).eq('user_id', userId).select(FIELDS).single();
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return data;
}

export async function deleteLearnerProfile(userId: string): Promise<void> {
  const { error } = await supabase.from('learner_profiles').delete().eq('user_id', userId);
  if (error) throw new Error(getSupabaseErrorMessage(error));
}
