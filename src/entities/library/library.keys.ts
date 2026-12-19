import { facodiQueryKey } from '@/entities/facodi/queryKey';
import type { ResourceSearchParams, ResourceTopicParams } from '@/entities/library/library.api';

export const libraryKeys = {
  search: (params: ResourceSearchParams) => [...facodiQueryKey, 'resources', 'public', params] as const,
  topics: (params: ResourceTopicParams) => [...facodiQueryKey, 'public-resource-topic-facets', params] as const,
  resource: (slug: string) => [...facodiQueryKey, 'resource', slug] as const,
  resourceContext: (id: string) => [...facodiQueryKey, 'resource-context', id] as const,
  videoStudyReflection: (youtubeId: string) => [...facodiQueryKey, 'video-study-reflection', youtubeId] as const,
  channelVideos: (channel: string, excludeId: string) => [...facodiQueryKey, 'channel-videos', channel, excludeId] as const,
  featuredVideos: (limit: number) => [...facodiQueryKey, 'featured-videos', limit] as const,
};
