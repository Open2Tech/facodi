import { queryOptions } from '@tanstack/react-query';
import { courseKeys } from '@/entities/course/course.keys';
import { getUnit } from '@/entities/course/course.api';

/** Shared options so intent prefetch and the destination route use the same cache entry. */
export function unitQueryOptions(courseSlug: string, unitSlug: string) {
  return queryOptions({
    queryKey: courseKeys.unit(courseSlug, unitSlug),
    queryFn: ({ signal }) => getUnit(courseSlug, unitSlug, signal),
    staleTime: 60_000,
  });
}
