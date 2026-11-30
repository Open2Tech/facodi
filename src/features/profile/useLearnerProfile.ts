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
  const refresh = () => client.invalidateQueries({ queryKey: learnerProfileKeys.mine(userId) });
  const save = useMutation({ mutationFn: (values: LearnerProfileValues) => saveLearnerProfile(userId, values), onSuccess: refresh });
  const remove = useMutation({ mutationFn: () => deleteLearnerProfile(userId), onSuccess: refresh });
  const withdraw = useMutation({ mutationFn: () => withdrawLearnerImpact(userId), onSuccess: refresh });
  return { save, remove, withdraw };
}
