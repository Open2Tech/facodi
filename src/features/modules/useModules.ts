import { useQuery } from '@tanstack/react-query';
import { getModule, getModuleItems, getModuleUnits, listPublicFormulaReferences } from '@/entities/module/module.api';

export function useModule(slug: string) {
  const module = useQuery({
    queryKey: ['facodi','modules','detail',slug],
    queryFn: ({ signal }) => getModule(slug, signal),
    enabled: !!slug,
    staleTime: 10 * 60_000,
  });
  const id = module.data?.id;
  const contents = useQuery({
    queryKey: ['facodi','modules','items',id],
    queryFn: ({ signal }) => getModuleItems(id!, signal),
    enabled: !!id,
    staleTime: 10 * 60_000,
  });
  return { module, contents };
}

export function useModuleContext(id: string | undefined) {
  return useQuery({
    queryKey: ['facodi','modules','units',id],
    queryFn: ({ signal }) => getModuleUnits(id!, signal),
    enabled: !!id,
    staleTime: 10 * 60_000,
  });
}

export function useFormulaReferences() {
  return useQuery({
    queryKey: ['facodi','modules','formula-references'],
    queryFn: ({ signal }) => listPublicFormulaReferences(signal),
    staleTime: 10 * 60_000,
  });
}
