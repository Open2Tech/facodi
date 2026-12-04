import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/useAuth';
import { listCommunityOverviewData } from '@/entities/course/linkedCatalogAssets.api';
import { courseKeys } from '@/entities/course/course.keys';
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

/** One batched catalogue overview, private to the signed-in learner. No requests for guests. */
export function useCommunityProgressOverview(courseIds: string[]) {
  const { user } = useAuth();
  const userId = user?.id ?? '';
  const ids = [...new Set(courseIds)].sort();
  return useQuery({
    queryKey: courseKeys.communityProgressOverview(userId, ids),
    enabled: !!userId && ids.length > 0,
    queryFn: async ({ signal }) => {
      const { relations, activeModules, progress } = await listCommunityOverviewData(ids, signal);
      return summarizeCommunityProgress(relations, activeModules, progress);
    },
    staleTime: 30_000,
  });
}
