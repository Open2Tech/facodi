import { useQuery } from '@tanstack/react-query';
import { listFacodiEmailTemplates } from '@/entities/editorial/emailTemplates.api';
import { editorialKeys } from '@/entities/editorial/editorial.keys';

export function useEmailTemplates() {
  return useQuery({
    queryKey: editorialKeys.emailTemplates('pt-PT'),
    queryFn: listFacodiEmailTemplates,
    staleTime: 5 * 60_000,
  });
}
