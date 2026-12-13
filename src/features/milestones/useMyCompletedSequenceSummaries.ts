import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { sequenceKeys } from '@/entities/sequence/sequence.keys';
import { listMyCompletions, listPublishedSequenceSummaries } from '@/entities/sequence/sequence.api';
import { useAuth } from '@/features/auth/useAuth';

/** Private completions paired with only the public sequence metadata they reference. */
export function useMyCompletedSequenceSummaries() {
  const { user } = useAuth();
  const completions = useQuery({
    queryKey: sequenceKeys.milestones(user?.id ?? ''),
    queryFn: ({ signal }) => listMyCompletions(user!.id, signal),
    enabled: !!user,
  });
  const ids = useMemo(
    () => [...new Set(completions.data?.map(item => item.playlistId) ?? [])].sort(),
    [completions.data],
  );
  const summaries = useQuery({
    queryKey: sequenceKeys.completedSummaries(user?.id ?? '', ids),
    queryFn: ({ signal }) => listPublishedSequenceSummaries(ids, signal),
    enabled: !!user && completions.isSuccess && ids.length > 0,
    staleTime: 5 * 60_000,
  });
  const hasSummaries = ids.length > 0;

  return {
    completions: completions.data,
    sequences: completions.isSuccess ? (hasSummaries ? summaries.data : []) : undefined,
    isPending: completions.isPending || (hasSummaries && summaries.isPending),
    isError: completions.isError || (hasSummaries && summaries.isError),
    retry: () => {
      void completions.refetch();
      if (hasSummaries) void summaries.refetch();
    },
  };
}
