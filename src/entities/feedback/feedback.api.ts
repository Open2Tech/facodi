import { supabase } from '@/shared/api/supabase/supabaseClient';
import { getSupabaseErrorMessage } from '@/shared/api/supabase/supabaseErrors';

// RLS limits every call to the signed-in learner's own answer.

/** The learner's answer for a resource: true, false, or null when not answered yet. */
export async function getMyFeedback(learningObjectId: string, signal?: AbortSignal): Promise<boolean | null> {
  let query = supabase.from('resource_feedback').select('helpful').eq('learning_object_id', learningObjectId);
  if (signal) query = query.abortSignal(signal);
  const { data, error } = await query.maybeSingle();
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return data ? data.helpful : null;
}

/** One answer per learner and resource; answering again changes it. `owner_id` comes from the session. */
export async function saveMyFeedback(learningObjectId: string, helpful: boolean): Promise<boolean> {
  const { data, error } = await supabase.from('resource_feedback')
    .upsert({ learning_object_id: learningObjectId, helpful }, { onConflict: 'owner_id,learning_object_id' }).select('helpful');
  if (error) throw new Error(getSupabaseErrorMessage(error));
  if (!data?.length) throw new Error('feedback_not_saved');
  return data[0].helpful;
}
