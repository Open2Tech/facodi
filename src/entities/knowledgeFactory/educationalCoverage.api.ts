import { supabase } from '@/shared/api/supabase/supabaseClient';
import { getSupabaseErrorMessage } from '@/shared/api/supabase/supabaseErrors';
import { coverageSchema, alignmentDetailSchema } from './educationalCoverage';

export async function fetchEducationalCoverage() {
  const { data, error } = await supabase.rpc('kf_educational_coverage_summary_v1');
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return coverageSchema.parse(data);
}

export async function fetchEducationalCoverageUnit(unitId: string) {
  const { data, error } = await supabase.rpc('kf_educational_coverage_unit_v1', {p_unit_id:unitId});
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return alignmentDetailSchema.nullable().parse(data);
}
