import { z } from 'zod';
import { supabase } from '@/shared/api/supabase/supabaseClient';
import { getSupabaseErrorMessage } from '@/shared/api/supabase/supabaseErrors';
import type { Database } from '@/integrations/supabase/types';

type LearningFunctions = Pick<Database['facodi']['Functions'],
  'get_public_course_year_journey_v1' | 'list_public_course_creator_playlists_v1'
  | 'get_public_editorial_playlist_study_guide_v1' | 'get_public_course_creator_video_study_v1'
  | 'get_my_course_study_modules_v1'>;

export const journeyYearSchema = z.object({
  school_year: z.number(),
  year_title: z.string(),
  year_description: z.string().nullable().optional(),
  unit_count: z.number(),
  units: z.array(z.object({
    unit_code: z.string().nullable().optional(),
    unit_title: z.string(),
    unit_slug: z.string(),
    study_module_slug: z.string().nullable().optional(),
    study_topic_count: z.number(),
    reading_count: z.number(),
    video_count: z.number(),
    playlist_count: z.number(),
  })),
  interdisciplinary_projects: z.array(z.object({
    title: z.string(),
    slug: z.string(),
    challenge: z.string().nullable().optional(),
  })),
});

export const courseCreatorPlaylistSchema = z.object({
  playlist_slug: z.string(),
  playlist_title: z.string(),
  item_count: z.number(),
  guide_slug: z.string().nullable().optional(),
  connected_curricular_units: z.array(z.object({ year: z.number() })),
});

export const editorialPlaylistGuideSchema = z.object({
  playlist_id: z.string(),
  playlist_title: z.string(),
  item_count: z.number(),
  guide_title: z.string(),
  guide_slug: z.string(),
  learning_goal: z.string().nullable().optional(),
  guiding_questions: z.array(z.string()),
  practical_activity: z.string().nullable().optional(),
  suggested_deliverable: z.string().nullable().optional(),
  self_review_criteria: z.string().nullable().optional(),
  teacher_approved: z.boolean(),
});

export const creatorVideoReflectionSchema = z.object({
  video_id: z.string(),
  video_title: z.string(),
  study_topic_slug: z.string(),
  guiding_question: z.string(),
  practice_activity: z.string(),
  self_review_criteria: z.string().nullable().optional(),
  syllabus_links: z.array(z.object({ year: z.number(), unit_title: z.string(), unit_slug: z.string() })),
  editorial_playlists: z.array(z.object({ playlist_slug: z.string(), playlist_title: z.string() })),
  teacher_approved: z.boolean(),
});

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
