import { useQuery } from '@tanstack/react-query';
import { courseKeys } from '@/entities/course/course.keys';
import {
  courseCreatorPlaylistSchema,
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
