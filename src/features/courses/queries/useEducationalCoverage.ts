import type { MaintenanceFilters } from '@/entities/course/educationalCoverage';
import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/useAuth';
import { canAccessFacodiRoute } from '@/entities/facodi/access';
import { courseKeys } from '@/entities/course/course.keys';
import { fetchEducationalCoverage, refreshEducationalCoverageDepth, fetchEducationalCoverageUnit, fetchResourceMaintenance } from '@/entities/course/educationalCoverage.api';

export function useEducationalCoverage() {
  const { user, role } = useAuth();
  const queryClient = useQueryClient();
  const enabled = Boolean(user && canAccessFacodiRoute(role, 'editor'));
  const userId = user?.id;
  const query = useQuery({
    queryKey: courseKeys.educationalCoverage(userId),
    queryFn: fetchEducationalCoverage,
    enabled,
    staleTime: 60_000,
  });
  // The summary serves the last depth snapshot at once; a refresh runs alongside and only
  // triggers a refetch when it produced newer depth rows.
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    const queryKey = courseKeys.educationalCoverage(userId);
    void Promise.all([
      refreshEducationalCoverageDepth(),
      queryClient.ensureQueryData({ queryKey, queryFn: fetchEducationalCoverage }),
    ]).then(([measuredAt, summary]) => {
      const previous = summary.depth_measured_at;
      if (active && measuredAt && previous && Date.parse(measuredAt) > Date.parse(previous)) {
        void queryClient.invalidateQueries({ queryKey, exact: true });
      }
    }).catch(() => undefined);
    return () => { active = false; };
  }, [enabled, userId, queryClient]);
  return query;
}

export function useEducationalCoverageUnit(unitId: string, open: boolean) {
  const { user, role } = useAuth();
  return useQuery({
    queryKey: courseKeys.educationalCoverageUnit(user?.id,unitId),
    queryFn: () => fetchEducationalCoverageUnit(unitId),
    enabled: Boolean(open && user && canAccessFacodiRoute(role,'editor')),
    staleTime: 60_000,
  });
}

export function useResourceMaintenance(filters:MaintenanceFilters,open:boolean) {
 const {user,role}=useAuth();
 return useQuery({
  queryKey:courseKeys.resourceMaintenance(user?.id,filters.course,filters.institution,filters.status,filters.type,filters.page),
  queryFn:()=>fetchResourceMaintenance(filters),
  enabled:Boolean(open&&user&&canAccessFacodiRoute(role,'editor')),
  staleTime:60_000
 });
}
