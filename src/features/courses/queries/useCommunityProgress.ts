import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/useAuth';
import { listCommunityProgress, setCommunityProgress } from '@/entities/course/course.api';
import { courseKeys } from '@/entities/course/course.keys';

export type PathwayProgressRow = { module_id: string; status: string; completed_at: string | null; updated_at: string };

export function pathwayProgressSummary(ids: readonly string[], rows: readonly PathwayProgressRow[]) {
  const byId = new Map(rows.map(row => [row.module_id, row]));
  const completed = ids.filter(id => byId.get(id)?.status === 'completed').length;
  const started = ids.filter(id => byId.has(id)).length;
  const nextIndex = ids.findIndex(id => byId.get(id)?.status !== 'completed');
  return { byId, completed, started, nextLesson: nextIndex < 0 ? null : nextIndex + 1 };
}

/** Module progress is private to the authenticated learner; guests can still read all lessons. */
export function useCommunityProgress(courseId: string, ids: string[]) {
  const { user } = useAuth();
  const client = useQueryClient();
  const userId = user?.id ?? '';
  const key = courseKeys.communityProgress(userId, courseId, ids);
  const query = useQuery({
    queryKey: key,
    enabled: !!userId && ids.length > 0,
    queryFn: ({ signal }) => listCommunityProgress(ids, signal),
  });
  const refresh = () => client.invalidateQueries({ queryKey: courseKeys.communityProgressAll(userId) });
  const start = useMutation({
    mutationFn: async (moduleId: string) => {
      if (!userId || !ids.includes(moduleId)) return;
      await setCommunityProgress(moduleId);
    },
    onSuccess: refresh,
  });
  const toggle = useMutation({
    mutationFn: async ({ moduleId, completed }: { moduleId: string; completed: boolean }) => {
      if (!userId || !ids.includes(moduleId)) throw new Error('progress_not_saved');
      await setCommunityProgress(moduleId, completed);
    },
    onSuccess: refresh,
  });
  return { ...query, signedIn: !!userId, userId, start, toggle, ...pathwayProgressSummary(ids, query.data ?? []) };
}
