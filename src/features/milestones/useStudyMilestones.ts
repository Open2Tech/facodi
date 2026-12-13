import { useMemo } from 'react';
import { useNotebook } from '@/features/notes/useNotebook';
import { studyMilestones } from '@/entities/sequence/milestones';
import { useMyCompletedSequenceSummaries } from './useMyCompletedSequenceSummaries';

/** The signed-in learner's private milestones and weekly streak. */
export function useStudyMilestones() {
  const progress = useMyCompletedSequenceSummaries();
  const notebook = useNotebook();
  const data = useMemo(() => (progress.completions && progress.sequences
    ? studyMilestones({
      completions: progress.completions,
      itemCounts: new Map(progress.sequences.map(sequence => [sequence.id, sequence.itemCount])),
      notes: notebook.all.length,
    })
    : undefined), [progress.completions, progress.sequences, notebook.all.length]);
  return {
    data,
    isPending: progress.isPending,
    isError: progress.isError,
    retry: progress.retry,
  };
}
