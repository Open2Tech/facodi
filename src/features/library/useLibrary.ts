import { keepPreviousData, queryOptions, useQuery } from '@tanstack/react-query';
import { listPublicResourceTopics, listResources, type ResourceFacet, type ResourceSearchParams, type ResourceTopicParams } from '@/entities/library/library.api';
import { libraryKeys } from '@/entities/library/library.keys';

const allTopics: ResourceTopicParams = { search: '', language: '', objectType: '', area: '' };

function topicQueryOptions(params: ResourceTopicParams) {
  return queryOptions({
    queryKey: libraryKeys.topics(params),
    queryFn: ({ signal }) => listPublicResourceTopics(params, signal),
    staleTime: 5 * 60_000,
  });
}

function selectFeaturedTopics(topics: ResourceFacet[]) {
  return [...topics].sort((a, b) => b.count - a.count || a.value.localeCompare(b.value)).slice(0, 6);
}

export function useFeaturedResourceTopics(enabled: boolean) {
  return useQuery({ ...topicQueryOptions(allTopics), enabled, select: selectFeaturedTopics });
}

export function usePublicResourceTopics(params: ResourceTopicParams) {
  return useQuery(topicQueryOptions(params));
}

export function useResources(params: ResourceSearchParams) {
  return useQuery({
    queryKey: libraryKeys.search(params),
    queryFn: ({ signal }) => listResources(params, signal),
    placeholderData: keepPreviousData,
  });
}
