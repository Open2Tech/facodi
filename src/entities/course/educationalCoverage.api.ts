import { supabase } from '@/shared/api/supabase/supabaseClient';
import { getSupabaseErrorMessage } from '@/shared/api/supabase/supabaseErrors';
import { coverageSchema, alignmentDetailSchema, maintenanceSchema, maintenancePageSize, type MaintenanceFilters } from './educationalCoverage';

export async function fetchEducationalCoverage() {
  const { data, error } = await supabase.rpc('kf_educational_coverage_summary_v1');
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return coverageSchema.parse(data);
}

/** Best effort: returns the snapshot time, or null when the refresh failed or timed out. */
export async function refreshEducationalCoverageDepth() {
  const { data, error } = await supabase.rpc('kf_refresh_curricular_depth_snapshot_v1');
  return error || typeof data !== 'string' ? null : data;
}

export async function fetchEducationalCoverageUnit(unitId: string) {
  const { data, error } = await supabase.rpc('kf_educational_coverage_unit_v1', {p_unit_id:unitId});
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return alignmentDetailSchema.nullable().parse(data);
}

export async function fetchResourceMaintenance(filters:MaintenanceFilters) {
  const {data,error}=await supabase.rpc('kf_resource_maintenance_v1',{
    p_course_slug:filters.course,p_institution:filters.institution,
    p_status:filters.status,p_type:filters.type,p_limit:maintenancePageSize,p_offset:filters.page*maintenancePageSize
  });
  if(error) throw new Error(getSupabaseErrorMessage(error));
  return maintenanceSchema.parse(data);
}
