import { useQuery } from '@tanstack/react-query';
import { getModule, getModuleContents } from '@/entities/module/module.api';

export function useModule(slug: string) {
  const module = useQuery({
    queryKey: ['facodi','modules','detail',slug],
    queryFn: ({ signal }) => getModule(slug, signal),
    enabled: !!slug,
    staleTime: 10 * 60_000,
  });
  const id = module.data?.id;
  const contents = useQuery({
    queryKey: ['facodi','modules','contents',id],
    queryFn: ({ signal }) => getModuleContents(id!, signal),
    enabled: !!id,
    staleTime: 10 * 60_000,
  });
  return { module, contents };
}
