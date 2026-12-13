import { useQuery } from '@tanstack/react-query';
import { courseKeys } from '@/entities/course/course.keys';
import {
  courseCreatorPlaylistSchema, creatorVideoReflectionSchema, editorialPlaylistGuideSchema,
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

export function useCreatorLearning(kind: string, slug: string, youtubeId: string | null) {
  const isIfesPlaylist = kind === 'playlist' && slug.startsWith('facodi-playlist-ifes-');
  const isVideo = kind === 'video' && !!youtubeId;
  const playlist = useQuery({
    queryKey: courseKeys.playlistCompanion(slug),
    queryFn: ({ signal }) => publicLearningRows('get_public_editorial_playlist_study_guide_v1',
      { p_playlist_slug: slug }, editorialPlaylistGuideSchema, signal),
    enabled: isIfesPlaylist,
    staleTime: 5 * 60_000,
  });
  const video = useQuery({
    queryKey: courseKeys.creatorVideoReflection(youtubeId),
    queryFn: ({ signal }) => {
      if (!youtubeId) throw new Error('A YouTube identifier is required for video reflection');
      return publicLearningRows('get_public_course_creator_video_study_v1',
        { p_youtube_id: youtubeId }, creatorVideoReflectionSchema, signal);
    },
    enabled: isVideo,
    staleTime: 5 * 60_000,
  });
  return { isIfesPlaylist, isVideo, playlist, video };
}
