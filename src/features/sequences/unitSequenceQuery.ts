import { queryOptions, type QueryClient } from '@tanstack/react-query';
import { listSequencesForUnit, listSequencesForUnitPath } from '@/entities/sequence/sequence.api';
import { sequenceKeys } from '@/entities/sequence/sequence.keys';
import { unitQueryOptions } from '@/features/courses/queries/unitQuery';

export function unitSequenceQueryOptions(client: QueryClient, courseSlug: string, unitSlug: string) {
  return queryOptions({
    queryKey: sequenceKeys.forUnitPath(courseSlug, unitSlug),
    queryFn: async ({ signal }) => {
      const sequences = await listSequencesForUnitPath(courseSlug, unitSlug, signal);
      if (sequences !== null) return sequences;
      const unit = await client.fetchQuery(unitQueryOptions(courseSlug, unitSlug));
      return unit ? listSequencesForUnit(unit.unit.id, signal) : [];
    },
    enabled: !!courseSlug && !!unitSlug,
    staleTime: 5 * 60_000,
  });
}
