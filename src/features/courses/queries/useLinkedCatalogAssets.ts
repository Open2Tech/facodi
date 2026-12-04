import { useQuery } from '@tanstack/react-query';
import { courseKeys } from '@/entities/course/course.keys';

import { listLinkedCatalogAssetGroups, listModuleProgression, type LinkedAssetType } from '@/entities/course/linkedCatalogAssets.api';
export type { LinkedCatalogAsset } from '@/entities/course/linkedCatalogAssets.api';

export function useLinkedCatalogAssets(parentId: string | null | undefined, type: LinkedAssetType) {
  const query = useLinkedCatalogAssetGroups(parentId, [type]);
  return { ...query, data: query.data?.[type] };
}

export function useLinkedCatalogAssetGroups(parentId: string | null | undefined, types: readonly LinkedAssetType[]) {
  return useQuery({
    queryKey: courseKeys.linkedAssets(parentId ?? '', types),
    queryFn: ({ signal }) => listLinkedCatalogAssetGroups(parentId!, types, signal),
    enabled: !!parentId,
    staleTime: 10 * 60_000,
  });
}

/** UC modules, playlists and readings share the same RLS-visible relation request. */
export function useUnitLinkedCatalogAssets(parentId: string | null | undefined) {
  const query = useLinkedCatalogAssetGroups(parentId, ['playlist', 'module', 'external_resource']);
  return {
    playlistsQuery: { ...query, data: query.data?.playlist },
    modulesQuery: { ...query, data: query.data?.module },
    readingsQuery: { ...query, data: query.data?.external_resource?.flatMap(asset =>
      asset.sourceUrl?.startsWith('https://') ? [{ ...asset, sourceUrl: asset.sourceUrl }] : []) },
  };
}

export function useModuleProgression(moduleId: string | null | undefined) {
  return useQuery({
    queryKey: ['facodi', 'module-progression', moduleId ?? ''],
    queryFn: ({ signal }) => listModuleProgression(moduleId!, signal),
    enabled: !!moduleId,
    staleTime: 10 * 60_000,
  });
}
