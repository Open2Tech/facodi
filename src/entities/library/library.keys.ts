import type { ResourceSearchParams, ResourceTopicParams } from '@/entities/library/library.api';

export const libraryKeys = {
  search: (params: ResourceSearchParams) => ['facodi', 'resources', 'public', params] as const,
  topics: (params: ResourceTopicParams) => ['facodi', 'public-resource-topic-facets', params] as const,
};
