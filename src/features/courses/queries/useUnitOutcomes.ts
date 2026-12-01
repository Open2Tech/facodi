import { useQuery } from '@tanstack/react-query';
import { listUnitOutcomes } from '@/entities/course/course.api';
import { courseKeys } from '@/entities/course/course.keys';
export type { UnitOutcome } from '@/entities/course/course.types';

export function useUnitOutcomes(learningObjectId: string | null | undefined) {
  return useQuery({
    queryKey: courseKeys.outcomes(learningObjectId ?? ''),
    queryFn: ({ signal }) => listUnitOutcomes(learningObjectId!, signal),
    enabled: Boolean(learningObjectId),
    staleTime: 5 * 60 * 1000,
  });
}
