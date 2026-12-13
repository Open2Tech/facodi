import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  listMyParticipationRequests, listPendingParticipationRequests, reviewParticipationRequest,
  submitParticipationRequest, withdrawParticipationRequest, type ParticipationDecision, type ParticipationInsert,
} from '@/entities/community/community.api';
import { communityKeys } from '@/entities/community/community.keys';

export type ParticipationSubmission = {
  interest: ParticipationInsert['interest'];
  motivation: string;
  portfolioUrl: string;
  consent: boolean;
};

function useInvalidateParticipation() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: communityKeys.participation() });
}

export function useMyParticipationRequests(userId: string | undefined) {
  return useQuery({
    queryKey: communityKeys.mine(userId),
    enabled: !!userId,
    queryFn: () => listMyParticipationRequests(userId ?? ''),
  });
}

export function useSubmitParticipation(userId: string | undefined) {
  const { t } = useTranslation();
  const invalidate = useInvalidateParticipation();
  return useMutation({
    mutationFn: async ({ interest, motivation, portfolioUrl, consent }: ParticipationSubmission) => {
      if (!userId || !consent) throw new Error(t('communityJoin.consentRequired'));
      await submitParticipationRequest({
        submitted_by: userId,
        interest,
        motivation: motivation.trim(),
        portfolio_url: portfolioUrl.trim() || null,
        consent_to_contact: true,
      });
    },
    onSuccess: invalidate,
  });
}

export function useWithdrawParticipation(userId: string | undefined) {
  const { t } = useTranslation();
  const invalidate = useInvalidateParticipation();
  return useMutation({
    mutationFn: async (id: string) => {
      if (!userId) throw new Error(t('communityJoin.consentRequired'));
      const data = await withdrawParticipationRequest(id, userId);
      if (!data || data.length !== 1) throw new Error(t('communityJoin.withdrawUnavailable'));
    },
    onSuccess: invalidate,
  });
}

export function usePendingParticipationRequests() {
  return useQuery({
    queryKey: communityKeys.editorPending(),
    queryFn: listPendingParticipationRequests,
  });
}

export function useReviewParticipation() {
  const { t } = useTranslation();
  const invalidate = useInvalidateParticipation();
  return useMutation({
    mutationFn: async ({ id, action, explanation }: { id: string; action: ParticipationDecision; explanation: string }) => {
      const data = await reviewParticipationRequest(id, action, explanation);
      if (!data || data.length !== 1) throw new Error(t('communityJoin.reviewNotApplied'));
    },
    onSuccess: invalidate,
  });
}
