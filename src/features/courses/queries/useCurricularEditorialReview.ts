import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { courseKeys } from '@/entities/course/course.keys';
import { listCurricularReviewQueue, recordCurricularReview, type CurricularReviewDecision, type CurricularReviewItem } from '@/entities/course/curricularEditorialReview.api';

export function useCurricularReviewQueue(userId: string, courseId: string | undefined) {
  return useQuery({
    queryKey: courseKeys.curricularReviewQueue(userId, courseId ?? ''),
    queryFn: ({ signal }) => {
      if (!courseId) throw new Error('A course is required for the curricular review queue');
      return listCurricularReviewQueue(courseId, signal);
    },
    enabled: !!courseId,
    retry: false,
  });
}

export function useRecordCurricularReview(userId: string, item: CurricularReviewItem) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ decision, note }: { decision: CurricularReviewDecision; note: string }) =>
      recordCurricularReview(item, decision, note),
    onSuccess: () => client.invalidateQueries({ queryKey: courseKeys.curricularReviewQueue(userId, item.course_id) }),
  });
}
