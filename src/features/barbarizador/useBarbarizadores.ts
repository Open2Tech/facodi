import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/useAuth';
import { barbarizadorKeys } from '@/entities/barbarizador/barbarizador.keys';
import { createBarbarizador, listBarbarizadores, updateBarbarizador, type Barbarizador } from '@/entities/barbarizador/barbarizador.api';
import type { BarbarizadorInput } from '@/entities/barbarizador/barbarizador';

export function useBarbarizadores() {
  const { user } = useAuth();
  const client = useQueryClient();
  const userId = user?.id ?? '';
  const key = barbarizadorKeys.mine(userId);
  const enabled = !!user && !user.is_anonymous;
  const query = useQuery({ queryKey: key, queryFn: ({ signal }) => listBarbarizadores(userId, signal), enabled });
  const invalidate = () => client.invalidateQueries({ queryKey: key });
  const create = useMutation({
    mutationFn: (input: BarbarizadorInput) => {
      if (!enabled) throw new Error('Authentication required');
      return createBarbarizador(input);
    },
    onSuccess: invalidate,
  });
  const update = useMutation({
    mutationFn: ({ plan, changes }: { plan: Barbarizador; changes: Parameters<typeof updateBarbarizador>[2] }) => {
      if (!enabled) throw new Error('Authentication required');
      return updateBarbarizador(userId, plan, changes);
    },
    onSettled: invalidate,
  });
  return { query, create, update, enabled };
}
