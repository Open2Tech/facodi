import { useQuery } from '@tanstack/react-query';
import { courseKeys } from '@/entities/course/course.keys';
import {
  courseCreatorPlaylistSchema, creatorVideoReflectionSchema,
  journeyYearSchema, publicLearningRows,
} from '@/entities/course/publicLearning.api';

export function useCourseLearningJourney(courseCode: string) {
  const years = useQuery({
    queryKey: courseKeys.studyYears(courseCode),
    queryFn: ({ signal }) => publicLearningRows('get_public_course_year_journey_v1',
      { p_course_code: courseCode }, journeyYearSchema, signal),
    staleTime: 5 * 60_000,
  });
  const playlists = useQuery({
    queryKey: courseKeys.creatorPlaylists(courseCode),
    queryFn: ({ signal }) => publicLearningRows('list_public_course_creator_playlists_v1',
      { p_course_code: courseCode }, courseCreatorPlaylistSchema, signal),
    staleTime: 5 * 60_000,
  });
  return { years, playlists };
}

export function useCreatorVideoReflection(youtubeId: string | null) {
  return useQuery({
    queryKey: courseKeys.creatorVideoReflection(youtubeId),
    queryFn: ({ signal }) => {
      if (!youtubeId) throw new Error('A YouTube identifier is required for video reflection');
      return publicLearningRows('get_public_course_creator_video_study_v1',
        { p_youtube_id: youtubeId }, creatorVideoReflectionSchema, signal);
    },
    enabled: !!youtubeId,
    staleTime: 5 * 60_000,
  });
}
