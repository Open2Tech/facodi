import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/shared/api/supabase/supabaseClient';
import { getSupabaseErrorMessage } from '@/shared/api/supabase/supabaseErrors';

export type ReviewSummary = { question_count: number; correct_count: number; missed_module_ids: string[] };
export type CommunityReviewResult = ReviewSummary & { course_id: string; updated_at: string };
export function summarizeReview(ids: string[], answers: Record<string, boolean>): ReviewSummary | null {
  if (!ids.length || new Set(ids).size !== ids.length || ids.some(id => typeof answers[id] !== 'boolean')) return null;
  const missed = ids.filter(id => answers[id] === false);
  return { question_count: ids.length, correct_count: ids.length - missed.length, missed_module_ids: missed };
}
const key = (userId: string) => ['facodi', 'community-review-results', userId];

export function useCommunityReviewResults(userId: string) {
  return useQuery({
    queryKey: key(userId),
    enabled: !!userId,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase.from('community_review_results')
        .select('course_id,question_count,correct_count,missed_module_ids,updated_at')
        .eq('user_id', userId).order('updated_at', { ascending: false }).abortSignal(signal);
      if (error) throw new Error(getSupabaseErrorMessage(error));
      return data;
    },
  });
}
export function useSaveCommunityReview(userId: string, courseId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (summary: ReviewSummary) => {
      if (!userId || !courseId) throw new Error('review_not_saved');
      const { error } = await supabase.from('community_review_results').upsert({
        user_id: userId, course_id: courseId, ...summary, updated_at: new Date().toISOString(),
      }, { onConflict: 'user_id,course_id' });
      if (error) throw new Error(getSupabaseErrorMessage(error));
    },
    onSuccess: () => client.invalidateQueries({ queryKey: key(userId) }),
  });
}
