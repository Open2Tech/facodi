import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { unitQueryOptions } from './unitQuery';
import { courseKeys } from '@/entities/course/course.keys';
import { listCultureFacets, listCultureResources, listCultureReview, releaseReviewedCulturalVideo, withdrawReviewedCulturalVideo } from '@/entities/course/course.api';
import { listCourseCurriculumArchives } from '@/entities/course/curriculumArchive.api';
import type { CultureWithdrawalPayload } from '@/entities/course/cultureWithdrawal';
import type { CultureReleasePayload } from '@/entities/course/cultureRelease';
import type { CultureParams } from '@/entities/course/culture';
import { listCommunityCourses, getResourceContext, listChannelVideos, listFeaturedVideos, listContainedVideos, changePublication, findContentOptions, getCatalogCounts, getCourse, listCourseUnits, getObjectTypeFacets, getOverview, getUnitFacets, getResource, listPublicCourses, listEditorial, listResources, listTopics, listUnits, saveContent } from '@/entities/course/course.api';
import type { CatalogParams, ContentKind } from '@/entities/course/course.types';
import { useAuth } from '@/features/auth/useAuth';
import { canAccessFacodiRoute } from '@/entities/facodi/access';

export function useCommunityCourses(enabled = true) {
  return useQuery({ queryKey: courseKeys.communityCourses(), queryFn: ({ signal }) => listCommunityCourses(signal), staleTime: 5 * 60_000, enabled });
}

export function usePublicCourses() {
  return useQuery({ queryKey: courseKeys.publicCourses(), queryFn: ({ signal }) => listPublicCourses(signal), staleTime: 5 * 60_000 });
}
export function useUnits(params: CatalogParams, enabled = true) {
  return useQuery({ queryKey: courseKeys.units(params), queryFn: ({ signal }) => listUnits(params, signal), placeholderData: keepPreviousData, enabled });
}
export function useUnitFacets() {
  return useQuery({ queryKey: courseKeys.unitFacets(), queryFn: ({ signal }) => getUnitFacets(signal), staleTime: 5 * 60_000 });
}
export function useUnit(courseSlug: string, unitSlug: string) {
  return useQuery(unitQueryOptions(courseSlug, unitSlug));
}
export function useCultureReview(page: number, enabled = true) {
  const { user, role } = useAuth();
  return useQuery({ queryKey: courseKeys.cultureReview(user?.id ?? '', page), queryFn: ({ signal }) => listCultureReview(page, signal), enabled: enabled && !!user && !user.is_anonymous && canAccessFacodiRoute(role, 'editor') });
}
export function useCultureRelease() {
  const client = useQueryClient();
  const { user, role } = useAuth();
  return useMutation({
    mutationFn: (payload: CultureReleasePayload) => {
      if (!user || user.is_anonymous || !canAccessFacodiRoute(role, 'editor')) throw new Error('culture_editor_required');
      return releaseReviewedCulturalVideo(payload);
    },
    retry: false,
    onSuccess: () => client.invalidateQueries({ queryKey: courseKeys.all }),
    onError: () => client.invalidateQueries({ queryKey: ['facodi', 'private', user?.id ?? '', 'culture-review'] }),
  });
}
export function useCultureWithdrawal() {
  const client = useQueryClient();
  const { user, role } = useAuth();
  return useMutation({
    mutationFn: (payload: CultureWithdrawalPayload) => {
      if (!user || user.is_anonymous || !canAccessFacodiRoute(role, 'editor')) throw new Error('culture_editor_required');
      return withdrawReviewedCulturalVideo(payload);
    },
    retry: false,
    onSuccess: () => client.invalidateQueries({ queryKey: courseKeys.all }),
    onError: () => client.invalidateQueries({ queryKey: ['facodi', 'private', user?.id ?? '', 'culture-review'] }),
  });
}
export function useCultureFacets(enabled = true) {
  return useQuery({ queryKey: courseKeys.cultureFacets(), queryFn: ({ signal }) => listCultureFacets(signal), enabled });
}
export function useCultureResources(params: CultureParams, enabled = true) {
  return useQuery({ queryKey: courseKeys.culture(params), queryFn: ({ signal }) => listCultureResources(params, signal), enabled });
}
export function useResources(params: CatalogParams) {
  return useQuery({ queryKey: courseKeys.resources(params), queryFn: ({ signal }) => listResources(params, signal), placeholderData: keepPreviousData });
}
export function useResourceContext(resource: { id: string; object_type: string } | null | undefined) {
  return useQuery({
    queryKey: courseKeys.resourceContext(resource?.id ?? ''),
    queryFn: ({ signal }) => getResourceContext(resource!, signal),
    enabled: !!resource,
  });
}
export function useUnitVideos(learningObjectId: string | null | undefined) {
  return useQuery({
    queryKey: courseKeys.unitVideos(learningObjectId ?? ''),
    queryFn: ({ signal }) => listContainedVideos(learningObjectId!, signal),
    enabled: !!learningObjectId,
  });
}
export function useChannelVideos(channel: string | null, excludeId: string) {
  return useQuery({
    queryKey: courseKeys.channelVideos(channel ?? '', excludeId),
    queryFn: ({ signal }) => listChannelVideos(channel!, excludeId, signal),
    enabled: !!channel && !!excludeId,
  });
}
export function useFeaturedVideos(limit = 8, enabled = true) {
  return useQuery({
    queryKey: courseKeys.featuredVideos(limit),
    queryFn: ({ signal }) => listFeaturedVideos(limit, signal),
    enabled,
    staleTime: 10 * 60_000,
  });
}
export function useCatalogCounts() {
  return useQuery({ queryKey: courseKeys.counts(), queryFn: ({ signal }) => getCatalogCounts(signal), staleTime: 5 * 60_000 });
}
export function useTopics(enabled = true) {
  return useQuery({ queryKey: courseKeys.topics(), queryFn: ({ signal }) => listTopics(6, signal), enabled, staleTime: 5 * 60_000 });
}
export function useCourseUnits(slug: string) {
  return useQuery({ queryKey: courseKeys.courseUnits(slug), queryFn: ({ signal }) => listCourseUnits(slug, signal), enabled: !!slug, staleTime: 5 * 60_000 });
}

export function useCourseCurriculumArchives(courseId: string) {
  return useQuery({
    queryKey: courseKeys.curriculumArchives(courseId),
    queryFn: ({ signal }) => listCourseCurriculumArchives(courseId, signal),
    staleTime: 10 * 60_000,
  });
}

export function useCourse(slug: string) {
  const course = useQuery({ queryKey: courseKeys.detail(slug), queryFn: ({ signal }) => getCourse(slug, signal), enabled: !!slug, staleTime: 5 * 60_000 });
  const units = useCourseUnits(slug);
  return { ...course, data: course.data ? { ...course.data, units: units.data ?? [] } : null, units };
}
export function useResource(slug: string, enabled = true) {
  return useQuery({ queryKey: courseKeys.resource(slug), queryFn: ({ signal }) => getResource(slug, signal), enabled });
}
export function useEditorial(kind: ContentKind, params: CatalogParams) {
  const { user, role } = useAuth();
  return useQuery({
    queryKey: courseKeys.editor(user?.id ?? '', kind, params),
    queryFn: ({ signal }) => listEditorial(kind, params, signal),
    // Only bridge refetches within the same kind and account; actions on a row must never target another table.
    placeholderData: (previous, previousQuery) => previousQuery?.queryKey[2] === (user?.id ?? '') && previousQuery.queryKey[3] === kind ? previous : undefined,
    enabled: !!user && canAccessFacodiRoute(role, 'editor'),
  });
}
export function useObjectTypeFacets(enabled: boolean) {
  const { user, role } = useAuth();
  return useQuery({
    queryKey: courseKeys.objectTypes(user?.id ?? ''),
    queryFn: ({ signal }) => getObjectTypeFacets(signal),
    enabled: enabled && !!user && canAccessFacodiRoute(role, 'editor'),
  });
}
export function useContentOptions(kind: ContentKind, search: string, enabled: boolean) {
  const { user, role } = useAuth();
  return useQuery({
    queryKey: courseKeys.options(user?.id ?? '', kind, search),
    queryFn: ({ signal }) => findContentOptions(kind, search, signal),
    enabled: enabled && !!user && canAccessFacodiRoute(role, 'editor'),
  });
}
export function useOverview() {
  const { user, role } = useAuth();
  return useQuery({
    queryKey: courseKeys.overview(user?.id ?? ''),
    queryFn: ({ signal }) => getOverview(signal),
    enabled: !!user && role === 'admin',
  });
}
export function useContentMutations() {
  const client = useQueryClient();
  const invalidate = () => client.invalidateQueries({ queryKey: courseKeys.all });
  const save = useMutation({ mutationFn: saveContent, onSuccess: invalidate });
  const publish = useMutation({
    mutationFn: ({ kind, id, action }: { kind: ContentKind; id: string; action: 'publish' | 'archive' | 'draft' }) => changePublication(kind, id, action),
    onSuccess: invalidate,
  });
  return { save, publish };
}
