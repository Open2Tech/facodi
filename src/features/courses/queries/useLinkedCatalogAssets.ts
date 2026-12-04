import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/shared/api/supabase/supabaseClient';
import { getSupabaseErrorMessage } from '@/shared/api/supabase/supabaseErrors';

import { listLinkedCatalogAssetGroups, type LinkedCatalogAsset, type LinkedAssetType } from '@/entities/course/linkedCatalogAssets.api';
export type { LinkedCatalogAsset } from '@/entities/course/linkedCatalogAssets.api';

export function useLinkedCatalogAssets(parentId: string | null | undefined, type: LinkedAssetType) {
  return useQuery({
    queryKey: ['facodi', 'linked-catalog-assets', type, parentId ?? ''],
    queryFn: async ({ signal }) => (await listLinkedCatalogAssetGroups(parentId!, [type], signal))[type] ?? [],
    enabled: !!parentId,
    staleTime: 10 * 60_000,
  });
}

/** UC modules, playlists and readings share the same RLS-visible relation request. */
export function useUnitLinkedCatalogAssets(parentId: string | null | undefined) {
  const query = useQuery({
    queryKey: ['facodi', 'linked-catalog-assets', 'unit-materials', parentId ?? ''],
    queryFn: ({ signal }) => listLinkedCatalogAssetGroups(parentId!, ['playlist', 'module', 'external_resource'], signal),
    enabled: !!parentId,
    staleTime: 10 * 60_000,
  });
  return {
    playlistsQuery: { ...query, data: query.data?.playlist },
    modulesQuery: { ...query, data: query.data?.module },
    readingsQuery: { ...query, data: query.data?.external_resource?.flatMap(asset =>
      asset.sourceUrl?.startsWith('https://') ? [{ ...asset, sourceUrl: asset.sourceUrl }] : []) },
  };
}

/** Conceptual study progression only: authored, published module-to-module edges.
 * PostgreSQL RLS controls which prerequisite_of relations can be read by visitors.
 */
async function loadModuleProgression(moduleId: string, signal?: AbortSignal): Promise<{
  prerequisites: LinkedCatalogAsset[];
  nextModules: LinkedCatalogAsset[];
  relatedModules: LinkedCatalogAsset[];
}> {
  const [incoming, outgoing, relatedIncoming, relatedOutgoing] = await Promise.all([
    supabase.from('learning_object_relations')
      .select('parent_object_id')
      .eq('relation_type', 'prerequisite_of')
      .eq('child_object_id', moduleId)
      .limit(30).abortSignal(signal),
    supabase.from('learning_object_relations')
      .select('child_object_id')
      .eq('relation_type', 'prerequisite_of')
      .eq('parent_object_id', moduleId)
      .limit(30).abortSignal(signal),
    supabase.from('learning_object_relations')
      .select('parent_object_id')
      .eq('relation_type', 'correlates_with')
      .eq('child_object_id', moduleId)
      .limit(30).abortSignal(signal),
    supabase.from('learning_object_relations')
      .select('child_object_id')
      .eq('relation_type', 'correlates_with')
      .eq('parent_object_id', moduleId)
      .limit(30).abortSignal(signal),
  ]);
  if (incoming.error) throw new Error(getSupabaseErrorMessage(incoming.error));
  if (outgoing.error) throw new Error(getSupabaseErrorMessage(outgoing.error));
  if (relatedIncoming.error) throw new Error(getSupabaseErrorMessage(relatedIncoming.error));
  if (relatedOutgoing.error) throw new Error(getSupabaseErrorMessage(relatedOutgoing.error));

  const incomingIds = [...new Set((incoming.data ?? []).map(item => item.parent_object_id))];
  const outgoingIds = [...new Set((outgoing.data ?? []).map(item => item.child_object_id))];
  const relatedIds = [...new Set([
    ...(relatedIncoming.data ?? []).map(item => item.parent_object_id),
    ...(relatedOutgoing.data ?? []).map(item => item.child_object_id),
  ])].filter(id => id !== moduleId);
  const ids = [...new Set([...incomingIds, ...outgoingIds, ...relatedIds])];
  if (!ids.length) return { prerequisites: [], nextModules: [], relatedModules: [] };

  const { data, error } = await supabase.from('learning_objects')
    .select('id, slug, title, description, source_url')
    .in('id', ids)
    .eq('object_type', 'module')
    .eq('published', true)
    .eq('status', 'active')
    .abortSignal(signal);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  const byId = new Map((data ?? []).map(item => [item.id, {
    id: item.id, slug: item.slug, title: item.title,
    description: item.description, sourceUrl: item.source_url,
  } satisfies LinkedCatalogAsset]));
  const resolve = (values: string[]) => values.flatMap(id => {
    const item = byId.get(id);
    return item ? [item] : [];
  });
  return { prerequisites: resolve(incomingIds), nextModules: resolve(outgoingIds), relatedModules: resolve(relatedIds) };
}

export function useModuleProgression(moduleId: string | null | undefined) {
  return useQuery({
    queryKey: ['facodi', 'module-progression', moduleId ?? ''],
    queryFn: ({ signal }) => loadModuleProgression(moduleId!, signal),
    enabled: !!moduleId,
    staleTime: 10 * 60_000,
  });
}
