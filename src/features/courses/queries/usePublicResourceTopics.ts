import { useQuery } from '@tanstack/react-query';
import { listPublicResourceTopics } from '@/entities/course/course.api';
import { courseKeys } from '@/entities/course/course.keys';
import type { ResourceTopicParams } from '@/entities/course/course.types';
export type { ResourceTopicFacet } from '@/entities/course/course.types';

export function usePublicResourceTopics(params: ResourceTopicParams) {
  return useQuery({
    queryKey: courseKeys.resourceTopics(params),
    queryFn: ({ signal }) => listPublicResourceTopics(params, signal),
    staleTime: 5 * 60_000,
  });
}
