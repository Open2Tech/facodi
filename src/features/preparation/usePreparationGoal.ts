import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/useAuth';
import { preparationKeys } from '@/entities/preparation/preparation.keys';
import { getMyPreparationGoal, saveMyPreparationGoal } from '@/entities/preparation/preparation.api';
import { preparationGoalInputSchema, type PreparationGoalInput } from '@/entities/preparation/preparation';

export function usePreparationGoal() {
  const { user } = useAuth();
  const client = useQueryClient();
  const userId = user?.id ?? '';
  const key = preparationKeys.mine(userId);
  const query = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => getMyPreparationGoal(userId, signal),
    enabled: !!user && !!userId && !user.is_anonymous,
  });
  const save = useMutation({
    mutationFn: (input: PreparationGoalInput) => saveMyPreparationGoal(userId, preparationGoalInputSchema.parse(input)),
    onSuccess: goal => client.setQueryData(key, goal),
  });
  return { ...query, signedIn: !!user && !user.is_anonymous, save };
}
