import { useQuery } from '@tanstack/react-query';
import type { CultureParams } from '@/entities/culture/culture';
import { listCultureFacets, listCultureResources } from '@/entities/culture/culture.api';
import { cultureKeys } from '@/entities/culture/culture.keys';

export function useCultureFacets(enabled: boolean) {
  return useQuery({ queryKey: cultureKeys.facets(), queryFn: ({ signal }) => listCultureFacets(signal), enabled });
}

export function useCultureResources(params: CultureParams, enabled = true) {
  return useQuery({ queryKey: cultureKeys.resources(params), queryFn: ({ signal }) => listCultureResources(params, signal), enabled });
}
