import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { listCultureReview, releaseReviewedCulturalVideo, withdrawReviewedCulturalVideo } from '@/entities/culture/culture.api';
import { cultureKeys } from '@/entities/culture/culture.keys';
import { decideCulturalPath, editCulturalPathDraft, listCulturalPathReview, type CulturalPathDecision, type CulturalPathDraftEdit } from '@/entities/culture/culturePath.api';
import { canAccessFacodiRoute } from '@/entities/facodi/access';
import { facodiQueryKey } from '@/entities/facodi/queryKey';
import { useAuth } from '@/features/auth/useAuth';

export function useCultureReview(page: number, enabled: boolean) {
  const { user, role } = useAuth();
  return useQuery({
    queryKey: cultureKeys.videoReview(user?.id ?? '', page),
    queryFn: ({ signal }) => listCultureReview(page, signal),
    enabled: enabled && !!user && !user.is_anonymous && canAccessFacodiRoute(role, 'editor'),
  });
}

function useCultureDecision<Payload>(decide: (payload: Payload) => Promise<string>) {
  const client = useQueryClient();
  const { user, role } = useAuth();
  return useMutation({
    mutationFn: (payload: Payload) => {
      if (!user || user.is_anonymous || !canAccessFacodiRoute(role, 'editor')) throw new Error('culture_editor_required');
      return decide(payload);
    },
    retry: false,
    onSuccess: () => client.invalidateQueries({ queryKey: facodiQueryKey }),
    onError: () => client.invalidateQueries({ queryKey: cultureKeys.videoReviewQueue(user?.id ?? '') }),
  });
}

export function useCultureRelease() {
  return useCultureDecision(releaseReviewedCulturalVideo);
}

export function useCultureWithdrawal() {
  return useCultureDecision(withdrawReviewedCulturalVideo);
}

export function useCulturePathReview(reviewerId: string) {
  const client = useQueryClient();
  const queryKey = cultureKeys.pathReview(reviewerId);
  const query = useQuery({ queryKey, queryFn: ({ signal }) => listCulturalPathReview(signal) });
  const decision = useMutation({
    mutationFn: (payload: CulturalPathDecision) => decideCulturalPath(payload),
    retry: false,
    onSuccess: () => client.invalidateQueries({ queryKey: facodiQueryKey }),
    onError: () => client.invalidateQueries({ queryKey }),
  });
  const edit = useMutation({
    mutationFn: (payload: CulturalPathDraftEdit) => editCulturalPathDraft(payload),
    retry: false,
    onSuccess: () => client.invalidateQueries({ queryKey: facodiQueryKey }),
  });
  return { query, decision, edit };
}
