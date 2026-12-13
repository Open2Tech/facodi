import { useMemo } from 'react';
import { useAuth } from '@/features/auth/useAuth';
import { exploredUnitCodes } from '@/entities/sequence/courseMap';
import { useMyCompletedSequenceSummaries } from './useMyCompletedSequenceSummaries';

const NONE: ReadonlySet<string> = new Set();

/** Codes of the units the signed-in learner has explored; empty for visitors. Shares the milestones cache. */
export function useExploredUnits() {
  const { user } = useAuth();
  const progress = useMyCompletedSequenceSummaries();
  const explored = useMemo(() => (progress.completions && progress.sequences
    ? exploredUnitCodes(progress.completions, progress.sequences) : NONE), [progress.completions, progress.sequences]);
  return { signedIn: !!user, ready: !!user && !progress.isPending && !progress.isError, explored };
}
