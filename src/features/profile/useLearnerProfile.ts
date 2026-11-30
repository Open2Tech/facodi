import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getLearnerProfile, saveLearnerProfile, deleteLearnerProfile, withdrawLearnerImpact } from '@/entities/learner/learnerProfile.api';
import { learnerProfileKeys, type LearnerProfileValues } from '@/entities/learner/learnerProfile';

export function useLearnerProfile(userId: string) {
  return useQuery({
    queryKey: learnerProfileKeys.mine(userId),
    queryFn: ({ signal }) => getLearnerProfile(userId, signal),
    enabled: Boolean(userId),
  });
}

export function useLearnerProfileMutations(userId: string) {
  const client = useQueryClient();
  const key = learnerProfileKeys.mine(userId);
  // Replace stale private answers immediately after a successful server response.
  // A failed refetch must not leave the pre-withdrawal profile in the cache.
  const replace = async (data: Awaited<ReturnType<typeof getLearnerProfile>>) => {
    await client.cancelQueries({ queryKey: key, exact: true });
    client.setQueryData(key, data);
    return client.invalidateQueries({ queryKey: key, exact: true });
  };
  const save = useMutation({ mutationFn: (values: LearnerProfileValues) => saveLearnerProfile(userId, values), onSuccess: replace });
  const remove = useMutation({ mutationFn: () => deleteLearnerProfile(userId), onSuccess: () => replace(null) });
  const withdraw = useMutation({ mutationFn: () => withdrawLearnerImpact(userId), onSuccess: replace });
  return { save, remove, withdraw };
}
