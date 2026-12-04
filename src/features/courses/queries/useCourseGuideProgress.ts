import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { publicLearningRows } from '@/entities/course/publicLearning.api';

const progressRowSchema = z.object({
  module_slug: z.string(),
  unit_slug: z.string(),
  school_year: z.number(),
  status: z.enum(['in_progress', 'completed']).nullable(),
  completed_at: z.string().nullable(),
});

export const courseGuideProgressKey = (userId: string | undefined, courseCode: string) =>
  ['facodi', 'ifes-study-modules', userId, courseCode] as const;

/** A single cache entry per owner and course, shared with the annual study panel. */
export function useCourseGuideProgress(userId: string | undefined, courseCode: string) {
  return useQuery({
    queryKey: courseGuideProgressKey(userId, courseCode),
    enabled: Boolean(userId && courseCode),
    queryFn: ({ signal }) => publicLearningRows('get_my_course_study_modules_v1',
      { p_course_code: courseCode }, progressRowSchema, signal),
    staleTime: 30_000,
  });
}
