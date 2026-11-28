import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/useAuth';
import { supabase } from '@/shared/api/supabase/supabaseClient';
import { getSupabaseErrorMessage } from '@/shared/api/supabase/supabaseErrors';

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
  const key = ['facodi', 'community-progress', userId, courseId, ids];
  const query = useQuery({
    queryKey: key,
    enabled: !!userId && ids.length > 0,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase.rpc('get_my_community_progress_v1', { p_module_ids: ids }).abortSignal(signal);
      if (error) throw new Error(getSupabaseErrorMessage(error));
      return data;
    },
  });
  const refresh = () => client.invalidateQueries({ queryKey: ['facodi', 'community-progress', userId] });
  const start = useMutation({
    mutationFn: async (moduleId: string) => {
      if (!userId || !ids.includes(moduleId)) return;
      const { error } = await supabase.rpc('set_my_community_progress_v1', { p_module_id: moduleId });
      if (error) throw new Error(getSupabaseErrorMessage(error));
    },
    onSuccess: refresh,
  });
  const toggle = useMutation({
    mutationFn: async ({ moduleId, completed }: { moduleId: string; completed: boolean }) => {
      if (!userId || !ids.includes(moduleId)) throw new Error('progress_not_saved');
      const { error } = await supabase.rpc('set_my_community_progress_v1', { p_module_id: moduleId, p_completed: completed });
      if (error) throw new Error(getSupabaseErrorMessage(error));
    },
    onSuccess: refresh,
  });
  return { ...query, signedIn: !!userId, userId, start, toggle, ...pathwayProgressSummary(ids, query.data ?? []) };
}
