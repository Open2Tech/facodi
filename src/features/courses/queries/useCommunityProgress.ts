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
      const { data, error } = await supabase.from('study_module_progress')
        .select('module_id,status,completed_at,updated_at')
        .eq('user_id', userId).in('module_id', ids).abortSignal(signal);
      if (error) throw new Error(getSupabaseErrorMessage(error));
      return data;
    },
  });
  const refresh = () => client.invalidateQueries({ queryKey: ['facodi', 'community-progress', userId] });
  const start = useMutation({
    mutationFn: async (moduleId: string) => {
      if (!userId || !ids.includes(moduleId)) return;
      const { error } = await supabase.from('study_module_progress')
        .upsert({ user_id: userId, module_id: moduleId, status: 'in_progress', completion_source: 'self_reported' },
          { onConflict: 'user_id,module_id', ignoreDuplicates: true });
      if (error) throw new Error(getSupabaseErrorMessage(error));
    },
    onSuccess: refresh,
  });
  const toggle = useMutation({
    mutationFn: async ({ moduleId, completed }: { moduleId: string; completed: boolean }) => {
      if (!userId || !ids.includes(moduleId)) throw new Error('progress_not_saved');
      const patch = { status: completed ? 'completed' : 'in_progress', completed_at: completed ? new Date().toISOString() : null };
      // Only status and completed_at are writable on existing rows.
      const update = () => supabase.from('study_module_progress').update(patch)
        .eq('user_id', userId).eq('module_id', moduleId).select('module_id');
      const result = await update();
      if (result.error) throw new Error(getSupabaseErrorMessage(result.error));
      if (result.data.length) return;
      const inserted = await supabase.from('study_module_progress')
        .insert({ user_id: userId, module_id: moduleId, completion_source: 'self_reported', ...patch });
      if (inserted.error?.code === '23505') {
        const retry = await update();
        if (retry.error) throw new Error(getSupabaseErrorMessage(retry.error));
        if (retry.data.length) return;
        throw new Error('progress_not_saved');
      }
      if (inserted.error) throw new Error(getSupabaseErrorMessage(inserted.error));
    },
    onSuccess: refresh,
  });
  return { ...query, signedIn: !!userId, userId, start, toggle, ...pathwayProgressSummary(ids, query.data ?? []) };
}
