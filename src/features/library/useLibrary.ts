import { keepPreviousData, queryOptions, useQuery } from '@tanstack/react-query';
import { getResource, getResourceContext, getVideoStudyReflection, listChannelVideos, listFeaturedVideos, listPublicResourceTopics, listResources, type ResourceFacet, type ResourceSearchParams, type ResourceTopicParams } from '@/entities/library/library.api';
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

export function useResource(slug: string, enabled = true) {
  return useQuery({ queryKey: libraryKeys.resource(slug), queryFn: ({ signal }) => getResource(slug, signal), enabled });
}

export function useResourceContext(resource: { id: string; object_type: string }) {
  return useQuery({
    queryKey: libraryKeys.resourceContext(resource.id),
    queryFn: ({ signal }) => getResourceContext(resource, signal),
  });
}

export function useVideoStudyReflection(youtubeId: string) {
  return useQuery({
    queryKey: libraryKeys.videoStudyReflection(youtubeId),
    queryFn: ({ signal }) => getVideoStudyReflection(youtubeId, signal),
    staleTime: 5 * 60_000,
  });
}

export function useChannelVideos(channel: string | null, excludeId: string) {
  return useQuery({
    queryKey: libraryKeys.channelVideos(channel ?? '', excludeId),
    queryFn: ({ signal }) => listChannelVideos(channel!, excludeId, signal),
    enabled: !!channel && !!excludeId,
  });
}

export function useFeaturedVideos(limit = 8, enabled = true) {
  return useQuery({
    queryKey: libraryKeys.featuredVideos(limit),
    queryFn: ({ signal }) => listFeaturedVideos(limit, signal),
    enabled,
    staleTime: 10 * 60_000,
  });
}
