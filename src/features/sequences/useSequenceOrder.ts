import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getEditorialSequenceOrder, reorderEditorialSequence } from '@/entities/sequence/sequence.api';
import { sequenceKeys } from '@/entities/sequence/sequence.keys';
import { parseSequenceOrderSnapshot, type OrderConfirmation } from '@/entities/sequence/sequence-order';

export function useEditorialSequenceOrder(slug: string) {
  return useQuery({
    queryKey: sequenceKeys.editorOrder(slug),
    queryFn: async ({ signal }) => parseSequenceOrderSnapshot(await getEditorialSequenceOrder(slug, signal)),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
}

/** `isCurrent` re-validates the confirmation against the live snapshot when the request starts. */
export function useReorderEditorialSequence(slug: string, isCurrent: (accepted: OrderConfirmation) => boolean) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (accepted: OrderConfirmation) => {
      if (!isCurrent(accepted)) throw new Error('order_conflict');
      return reorderEditorialSequence(accepted.id, accepted.revision, [...accepted.original], [...accepted.proposed]);
    },
    onSuccess: () => Promise.all([
      client.invalidateQueries({ queryKey: sequenceKeys.editorOrder(slug) }),
      client.invalidateQueries({ queryKey: sequenceKeys.detail(slug) }),
      client.invalidateQueries({ queryKey: sequenceKeys.public }),
    ]),
  });
}
