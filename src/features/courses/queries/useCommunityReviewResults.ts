import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { listCommunityReviewResults, saveCommunityReviewResult } from '@/entities/course/course.api';
import { courseKeys } from '@/entities/course/course.keys';
import type { ReviewSummary } from '@/entities/course/course.types';

export function useCommunityReviewResults(userId: string) {
  return useQuery({
    queryKey: courseKeys.communityReviewResults(userId),
    enabled: !!userId,
    queryFn: ({ signal }) => listCommunityReviewResults(userId, signal),
  });
}
export function useSaveCommunityReview(userId: string, courseId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (summary: ReviewSummary) => {
      if (!userId || !courseId) throw new Error('review_not_saved');
      await saveCommunityReviewResult(userId, courseId, summary);
    },
    onSuccess: () => client.invalidateQueries({ queryKey: courseKeys.communityReviewResults(userId) }),
  });
}
