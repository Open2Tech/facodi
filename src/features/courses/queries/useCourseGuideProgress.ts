import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { z } from 'zod';
import { courseKeys } from '@/entities/course/course.keys';
import { setMyStudyModuleCompletion } from '@/entities/course/curricularProgress.api';
import { publicLearningRows } from '@/entities/course/publicLearning.api';

const progressRowSchema = z.object({
  module_slug: z.string(),
  unit_slug: z.string(),
  school_year: z.number(),
  status: z.enum(['in_progress', 'completed']).nullable(),
  completed_at: z.string().nullable(),
});

export const courseGuideProgressKey = courseKeys.courseGuideProgress;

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

export function useSaveCourseGuideProgress(userId: string | undefined, courseCode: string) {
  const { t } = useTranslation();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ slug, completed }: { slug: string; completed: boolean }) => {
      if (!userId) throw new Error(t('ifesProgress.saveError'));
      const data = await setMyStudyModuleCompletion(slug, completed);
      if (!Array.isArray(data) || !data.length) throw new Error(t('ifesProgress.saveError'));
    },
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: courseKeys.courseGuideProgress(userId, courseCode) });
      toast.success(t('ifesProgress.saved'));
    },
    onError: () => toast.error(t('ifesProgress.saveError')),
  });
}
