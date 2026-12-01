import { useQuery } from '@tanstack/react-query';
import { getCourseCoverage } from '@/entities/course/course.api';
import { courseKeys } from '@/entities/course/course.keys';

/** Server-side grouped counts are SECURITY INVOKER and respect the same RLS as resource pages. */
export function useCourseCoverage(courseId: string | undefined) {
  return useQuery({
    queryKey: courseKeys.coverage(courseId ?? ''),
    queryFn: ({ signal }) => getCourseCoverage(courseId!, signal),
    enabled: !!courseId,
    staleTime: 5 * 60_000,
  });
}
