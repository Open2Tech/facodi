import { supabase } from '@/shared/api/supabase/supabaseClient';
import { getSupabaseErrorMessage } from '@/shared/api/supabase/supabaseErrors';
import { coverageSchema } from './educationalCoverage';

export async function fetchEducationalCoverage() {
  const { data, error } = await supabase.rpc('kf_educational_coverage_v1');
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return coverageSchema.parse(data);
}
