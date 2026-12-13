import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { courseKeys } from '@/entities/course/course.keys';
import {
  listSchoolReviewCourses, listSchoolReviewQueue, recordSchoolReview,
  type SchoolReviewDecision, type SchoolReviewItem,
} from '@/entities/course/schoolEditorialReview.api';

export function useSchoolReviewCourses(userId: string) {
  return useQuery({
    queryKey: courseKeys.schoolReviewCourses(userId),
    queryFn: listSchoolReviewCourses,
    retry: false,
  });
}

export function useSchoolReviewQueue(userId: string, courseId: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: courseKeys.schoolReviewQueue(userId, courseId ?? ''),
    queryFn: () => {
      if (!courseId) throw new Error('A course is required for the school review queue');
      return listSchoolReviewQueue(courseId);
    },
    enabled: !!courseId && enabled,
    retry: false,
  });
}

export function useRecordSchoolReview(userId: string, item: SchoolReviewItem) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ decision, note }: { decision: SchoolReviewDecision; note: string }) =>
      recordSchoolReview(item, decision, note),
    onSuccess: () => client.invalidateQueries({ queryKey: courseKeys.schoolReviewQueue(userId, item.course_id) }),
  });
}
