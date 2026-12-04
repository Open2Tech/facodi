import { useQuery } from '@tanstack/react-query';
import { PAGE_SIZE } from '@/entities/course/course.types';
import { completeSequenceDirectory, listSequenceDirectoryPage, listSequenceSummaries } from '@/entities/sequence/sequence.api';
import { sequenceKeys } from '@/entities/sequence/sequence.keys';

const staleTime = 5 * 60_000;

export function useSequenceSummaries(ids: string[], enabled = true) {
  return useQuery({
    queryKey: [...sequenceKeys.directory, 'summaries', ids],
    queryFn: ({ signal }) => listSequenceSummaries(ids, signal),
    enabled: enabled && ids.length > 0,
    staleTime,
    retry: false,
  });
}

/** Default page is independent of the remaining directory. Filtered/deep-linked
 * results wait for the full lightweight scan, never search only the first page. */
export function useSequenceDirectory(requireComplete: boolean) {
  const first = useQuery({
    queryKey: [...sequenceKeys.directory, 'first'],
    queryFn: ({ signal }) => listSequenceDirectoryPage(undefined, signal),
    staleTime,
    retry: false,
  });
  const firstIds = (first.data ?? []).slice(0, PAGE_SIZE).map(row => row.id);
  const initial = useSequenceSummaries(firstIds, !requireComplete && first.isSuccess);
  const complete = useQuery({
    queryKey: [...sequenceKeys.directory, 'complete', first.dataUpdatedAt],
    queryFn: ({ signal }) => completeSequenceDirectory(first.data!, signal),
    enabled: first.isSuccess && (requireComplete || firstIds.length === 0 || initial.isSuccess || initial.isError),
    staleTime,
    retry: false,
  });
  return { first, complete };
}
