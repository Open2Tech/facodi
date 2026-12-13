import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  listApprovedProjectCredits, listProjectCreditCandidates, reviewProjectCredit, revokeProjectCredit,
} from '@/entities/project/project.api';
import { projectKeys } from '@/entities/project/project.keys';

type CreditReview = Parameters<typeof reviewProjectCredit>[0];

export function useProjectCreditCandidates() {
  return useQuery({ queryKey: projectKeys.creditCandidates(), queryFn: listProjectCreditCandidates });
}

export function useApprovedProjectCredits() {
  return useQuery({ queryKey: projectKeys.approvedCredits(), queryFn: listApprovedProjectCredits });
}

export function useReviewProjectCredit() {
  const { t } = useTranslation();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ acknowledged, review }: { acknowledged: boolean; review: CreditReview }) => {
      if (!acknowledged) throw new Error(t('projectCredits.ackRequired'));
      await reviewProjectCredit(review);
    },
    // Not awaited: the page releases the review form as soon as the decision is stored.
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: projectKeys.creditCandidates() });
      void client.invalidateQueries({ queryKey: projectKeys.publicDirectory() });
    },
  });
}

export function useRevokeProjectCredit() {
  const { t } = useTranslation();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ profileId, reason, acknowledged }: { profileId: string; reason: string; acknowledged: boolean }) => {
      if (!acknowledged || reason.trim().length < 25) throw new Error(t('projectCredits.withdrawValidation'));
      await revokeProjectCredit(profileId, reason.trim());
    },
    onSuccess: () => Promise.all([
      client.invalidateQueries({ queryKey: projectKeys.approvedCredits() }),
      client.invalidateQueries({ queryKey: projectKeys.publicDirectory() }),
    ]),
  });
}
