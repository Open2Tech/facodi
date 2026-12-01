import { supabase } from '@/shared/api/supabase/supabaseClient';
import { getSupabaseErrorMessage } from '@/shared/api/supabase/supabaseErrors';

export async function listCourseCurriculumArchives(courseId: string, signal?: AbortSignal) {
  const { data, error } = await supabase
    .from('course_curriculum_archives')
    .select('id,academic_year,unique_unit_count,programme_ects,official_source_url,plan,comparison')
    .eq('course_id', courseId)
    .eq('status', 'archived')
    .eq('published', true)
    .order('academic_year', { ascending: false })
    .limit(3)
    .abortSignal(signal);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return data ?? [];
}
