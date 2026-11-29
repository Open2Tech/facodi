import { queryOptions } from '@tanstack/react-query';
import { sequenceKeys } from '@/entities/sequence/sequence.keys';
import { getSequence } from '@/entities/sequence/sequence.api';

/** Shared public detail options for intent prefetch and the destination route. */
export function sequenceQueryOptions(slug: string) {
  return queryOptions({
    queryKey: sequenceKeys.detail(slug),
    queryFn: ({ signal }) => getSequence(slug, signal),
    staleTime: 60_000,
  });
}
