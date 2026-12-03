import type { MaintenanceFilters } from '@/entities/knowledgeFactory/educationalCoverage';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/useAuth';
import { canAccessFacodiRoute } from '@/entities/facodi/access';
import { knowledgeFactoryKeys } from '@/entities/knowledgeFactory/knowledgeFactory.keys';
import { fetchEducationalCoverage, fetchEducationalCoverageUnit, fetchResourceMaintenance } from '@/entities/knowledgeFactory/educationalCoverage.api';

export function useEducationalCoverage() {
  const { user, role } = useAuth();
  return useQuery({
    queryKey: knowledgeFactoryKeys.coverage(user?.id),
    queryFn: fetchEducationalCoverage,
    enabled: Boolean(user && canAccessFacodiRoute(role, 'editor')),
    staleTime: 60_000,
  });
}

export function useEducationalCoverageUnit(unitId: string, open: boolean) {
  const { user, role } = useAuth();
  return useQuery({
    queryKey: knowledgeFactoryKeys.coverageUnit(user?.id,unitId),
    queryFn: () => fetchEducationalCoverageUnit(unitId),
    enabled: Boolean(open && user && canAccessFacodiRoute(role,'editor')),
    staleTime: 60_000,
  });
}

export function useResourceMaintenance(filters:MaintenanceFilters,open:boolean) {
 const {user,role}=useAuth();
 return useQuery({
  queryKey:knowledgeFactoryKeys.maintenance(user?.id,filters.course,filters.institution,filters.status,filters.type,filters.page),
  queryFn:()=>fetchResourceMaintenance(filters),
  enabled:Boolean(open&&user&&canAccessFacodiRoute(role,'editor')),
  staleTime:60_000
 });
}
