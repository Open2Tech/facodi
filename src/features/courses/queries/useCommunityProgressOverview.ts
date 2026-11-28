import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/useAuth';
import { supabase } from '@/shared/api/supabase/supabaseClient';
import { getSupabaseErrorMessage } from '@/shared/api/supabase/supabaseErrors';
import { pathwayProgressSummary, type PathwayProgressRow } from './useCommunityProgress';

type Relation = { parent_object_id: string; child_object_id: string; position: number | null };
export type CommunityOverview = { total: number; completed: number; started: number; nextLesson: number | null; updatedAt: string };

export function summarizeCommunityProgress(relations: Relation[], activeModules: Set<string>, rows: PathwayProgressRow[]) {
  const grouped = new Map<string, string[]>();
  const ordered = [...relations].sort((a, b) => (a.position ?? Infinity) - (b.position ?? Infinity) || a.child_object_id.localeCompare(b.child_object_id));
  for (const relation of ordered) {
    if (!activeModules.has(relation.child_object_id)) continue;
    const ids = grouped.get(relation.parent_object_id) ?? [];
    if (!ids.includes(relation.child_object_id)) ids.push(relation.child_object_id);
    grouped.set(relation.parent_object_id, ids);
  }
  const result = new Map<string, CommunityOverview>();
  const byId = new Map(rows.map(row => [row.module_id, row]));
  for (const [courseId, ids] of grouped) {
    const own = ids.flatMap(id => byId.has(id) ? [byId.get(id)!] : []);
    if (!own.length) continue;
    const { completed, started, nextLesson } = pathwayProgressSummary(ids, own);
    const updatedAt = own.reduce((latest, row) => row.updated_at > latest ? row.updated_at : latest, '');
    result.set(courseId, { total: ids.length, completed, started, nextLesson, updatedAt });
  }
  return result;
}

function chunks<T>(values: T[], size = 60) {
  const result: T[][] = [];
  for (let i = 0; i < values.length; i += size) result.push(values.slice(i, i + size));
  return result;
}

/** One batched catalogue overview, private to the signed-in learner. No requests for guests. */
export function useCommunityProgressOverview(courseIds: string[]) {
  const { user } = useAuth();
  const userId = user?.id ?? '';
  const ids = [...new Set(courseIds)].sort();
  return useQuery({
    queryKey: ['facodi', 'community-progress', userId, 'overview', ids],
    enabled: !!userId && ids.length > 0,
    queryFn: async ({ signal }) => {
      const relations: Relation[] = [];
      for (const batch of chunks(ids)) {
        for (let offset = 0; ; offset += 500) {
          const { data, error } = await supabase.from('learning_object_relations')
            .select('parent_object_id,child_object_id,position').in('parent_object_id', batch)
            .eq('relation_type', 'contains').order('parent_object_id').order('position', { nullsFirst: false })
            .order('child_object_id').range(offset, offset + 499).abortSignal(signal);
          if (error) throw new Error(getSupabaseErrorMessage(error));
          relations.push(...data);
          if (data.length < 500) break;
        }
      }
      const activeModules = new Set<string>();
      const rows: PathwayProgressRow[] = [];
      const moduleIds = [...new Set(relations.map(row => row.child_object_id))];
      for (const batch of chunks(moduleIds)) {
        const [modules, progress] = await Promise.all([
          supabase.from('learning_objects').select('id').in('id', batch)
            .eq('object_type', 'module').eq('published', true).eq('status', 'active').abortSignal(signal),
          supabase.from('study_module_progress').select('module_id,status,completed_at,updated_at')
            .eq('user_id', userId).in('module_id', batch).abortSignal(signal),
        ]);
        if (modules.error) throw new Error(getSupabaseErrorMessage(modules.error));
        if (progress.error) throw new Error(getSupabaseErrorMessage(progress.error));
        for (const module of modules.data) activeModules.add(module.id);
        rows.push(...progress.data);
      }
      return summarizeCommunityProgress(relations, activeModules, rows);
    },
    staleTime: 30_000,
  });
}
