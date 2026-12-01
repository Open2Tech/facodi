import { z } from 'zod';
import { supabase } from '@/shared/api/supabase/supabaseClient';
import { getSupabaseErrorMessage } from '@/shared/api/supabase/supabaseErrors';
import { curricularProgressRowSchema } from './curricularProgress';

// Candidate v2 is called only on explicitly configured UCs, after backend deployment.
const rpc = (name: string, args: Record<string, unknown>) => {
  const client = supabase as unknown as { rpc: (name: string, args: Record<string, unknown>) =>
    Promise<{ data: unknown; error: { message: string; code?: string } | null }> };
  return client.rpc(name, args);
};

export async function listCurricularProgress(courseSlug: string) {
  const { data, error } = await rpc('get_my_curricular_module_progress_v2', { p_course_slug: courseSlug });
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return z.array(curricularProgressRowSchema).parse(data);
}

export async function setCurricularProgress(courseSlug: string, moduleId: string, completed: boolean) {
  const { data, error } = await rpc('set_my_curricular_module_progress_v2', {
    p_course_slug: courseSlug, p_module_id: moduleId, p_completed: completed,
  });
  if (error) throw new Error(getSupabaseErrorMessage(error));
  const result = z.array(z.object({ module_id: z.string().uuid(), completed: z.boolean() })).length(1).parse(data)[0];
  if (result.module_id !== moduleId || result.completed !== completed) throw new Error('Unexpected progress confirmation');
}

/** Returns the confirmed rows; an empty result means the completion was not recorded. */
export async function setMyStudyModuleCompletion(moduleSlug: string, completed: boolean) {
  const { data, error } = await supabase.rpc('set_my_study_module_completion_v1', {
    p_module_slug: moduleSlug,
    p_completed: completed,
  });
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return data;
}
