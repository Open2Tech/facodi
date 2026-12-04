import { z } from 'zod';
import { supabase } from '@/shared/api/supabase/supabaseClient';
import { getSupabaseErrorMessage } from '@/shared/api/supabase/supabaseErrors';
import type { Database } from '@/integrations/supabase/types';

type LearningFunctions = Pick<Database['facodi']['Functions'],
  'get_public_course_year_journey_v1' | 'list_public_course_creator_playlists_v1'
  | 'get_public_editorial_playlist_study_guide_v1' | 'get_public_course_creator_video_study_v1'
  | 'get_my_course_study_modules_v1'>;

/** Generated RPC arguments plus runtime validation for the nested educational JSON. */
export async function publicLearningRows<N extends keyof LearningFunctions, T extends z.ZodTypeAny>(
  functionName: N,
  arguments_: LearningFunctions[N]['Args'],
  rowSchema: T,
  signal?: AbortSignal,
): Promise<z.infer<T>[]> {
  const { data, error } = await supabase.rpc(functionName, arguments_).abortSignal(signal);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return z.array(rowSchema).parse(data ?? []);
}
