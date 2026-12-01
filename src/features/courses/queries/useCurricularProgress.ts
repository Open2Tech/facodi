import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { courseKeys } from '@/entities/course/course.keys';
import { listCurricularProgress, setCurricularProgress } from '@/entities/course/curricularProgress.api';

export function useCurricularProgress(userId: string | undefined, courseSlug: string) {
  return useQuery({
    queryKey: courseKeys.curricularProgress(userId ?? '', courseSlug),
    enabled: Boolean(userId && courseSlug),
    queryFn: () => listCurricularProgress(courseSlug),
    staleTime: 30_000,
  });
}

export function useSaveCurricularProgress(userId: string | undefined, courseSlug: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ moduleId, completed }: { moduleId: string; completed: boolean }) => {
      if (!userId) throw new Error('Authentication required');
      return setCurricularProgress(courseSlug, moduleId, completed);
    },
    onSuccess: async () => {
      if (!userId) return;
      await Promise.all([
        client.invalidateQueries({ queryKey: courseKeys.curricularProgressAll(userId) }),
        client.invalidateQueries({ queryKey: ['facodi', 'ifes-study-modules', userId] }),
        client.invalidateQueries({ queryKey: ['facodi', 'community-progress', userId] }),
      ]);
    },
  });
}
