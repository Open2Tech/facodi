import { supabase } from '@/shared/api/supabase/supabaseClient';
import { getSupabaseErrorMessage } from '@/shared/api/supabase/supabaseErrors';

export async function listEditorCourseReviewQueue(courseCode: string, limit: number, offset: number) {
  const { data, error } = await supabase.rpc('list_editor_course_review_queue_v1',
    { p_course_code: courseCode, p_limit: limit, p_offset: offset });
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return data;
}

export async function getEditorIfesCourseQuality(courseCode: string) {
  const { data, error } = await supabase.rpc('get_editor_ifes_course_quality_v1', { p_course_code: courseCode });
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return data;
}

export async function recordEditorCourseReview(issueKey: string, decision: string, reviewNote: string) {
  const { data, error } = await supabase.rpc('record_editor_course_review_v1',
    { p_issue_key: issueKey, p_decision: decision, p_review_note: reviewNote });
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return data;
}

export async function listLearningObjectLinks(ids: string[]) {
  const { data, error } = await supabase.from('learning_objects')
    .select('id,slug,source_url').in('id', ids);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return data;
}
