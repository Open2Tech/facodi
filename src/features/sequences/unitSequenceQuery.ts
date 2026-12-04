import { queryOptions, type QueryClient } from '@tanstack/react-query';
import { listSequencesForUnit } from '@/entities/sequence/sequence.api';
import { sequenceKeys } from '@/entities/sequence/sequence.keys';
import { unitQueryOptions } from '@/features/courses/queries/unitQuery';

export function unitSequenceQueryOptions(client: QueryClient, courseSlug: string, unitSlug: string) {
  return queryOptions({
    queryKey: sequenceKeys.forUnitPath(courseSlug, unitSlug),
    queryFn: async ({ signal }) => {
      // Reuse the page/prefetch lookup instead of the timeout-prone SQL path wrapper.
      const unit = await client.fetchQuery(unitQueryOptions(courseSlug, unitSlug));
      return unit ? listSequencesForUnit(unit.unit.id, signal) : [];
    },
    enabled: !!courseSlug && !!unitSlug,
    staleTime: 5 * 60_000,
  });
}
