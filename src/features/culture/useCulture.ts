import { useQuery } from '@tanstack/react-query';
import type { CultureParams } from '@/entities/culture/culture';
import { listCreditedCultureWorks, listCultureFacets, listCultureResources, listCultureWorkCredits } from '@/entities/culture/culture.api';
import { cultureKeys } from '@/entities/culture/culture.keys';

export function useCultureFacets(enabled: boolean) {
  return useQuery({ queryKey: cultureKeys.facets(), queryFn: ({ signal }) => listCultureFacets(signal), enabled });
}

export function useCultureResources(params: CultureParams, enabled = true) {
  return useQuery({ queryKey: cultureKeys.resources(params), queryFn: ({ signal }) => listCultureResources(params, signal), enabled });
}

export function useCultureWorkCredits(learningObjectId: string | undefined) {
  return useQuery({
    queryKey: cultureKeys.workCredits(learningObjectId ?? ''),
    queryFn: ({ signal }) => listCultureWorkCredits(learningObjectId!, signal),
    enabled: !!learningObjectId,
  });
}

export function useCreditedCultureWorks(profileId: string | undefined) {
  return useQuery({
    queryKey: cultureKeys.creditedWorks(profileId ?? ''),
    queryFn: ({ signal }) => listCreditedCultureWorks(profileId!, signal),
    enabled: !!profileId,
  });
}
