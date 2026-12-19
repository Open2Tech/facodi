import { supabase } from '@/shared/api/supabase/supabaseClient';
import type { CultureWithdrawalPayload } from '@/entities/course/cultureWithdrawal';
import type { CultureReleasePayload } from '@/entities/course/cultureRelease';
import { CULTURE_SOURCE_TYPES, cultureFacetOptions, type CultureParams } from '@/entities/course/culture';
import { getSupabaseErrorMessage } from '@/shared/api/supabase/supabaseErrors';
import { readAllPages } from '@/shared/api/supabase/pagination';
import { videoInfo } from '@/entities/course/video';
import { PUBLIC_LEARNING_OBJECT_STATUSES } from '@/entities/facodi/publication';
import { unitPath } from '@/entities/course/course.paths';
import { EDITORIAL_STATUSES, PAGE_SIZE, type CatalogParams, type ContentKind, type EditorialStatus, type Course, type CurricularUnit, type CourseInsert, type UnitInsert, type ResourceInsert, type LearningObject, type PublicCourse } from '@/entities/course/course.types';
import type { CommunityReviewResult, ResourceTopicFacet, ResourceTopicParams, ReviewSummary, UnitOutcome } from '@/entities/course/course.types';
import type { Json } from '@/integrations/supabase/types';

export async function listCommunityReviewResults(userId: string, signal?: AbortSignal): Promise<CommunityReviewResult[]> {
  const { data, error } = await supabase.from('community_review_results')
    .select('course_id,question_count,correct_count,missed_module_ids,updated_at')
    .eq('user_id', userId).order('updated_at', { ascending: false }).abortSignal(signal);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return data;
}

export async function saveCommunityReviewResult(userId: string, courseId: string, summary: ReviewSummary): Promise<void> {
  const { error } = await supabase.from('community_review_results').upsert({
    user_id: userId, course_id: courseId, ...summary, updated_at: new Date().toISOString(),
  }, { onConflict: 'user_id,course_id' });
  if (error) throw new Error(getSupabaseErrorMessage(error));
}

export async function listCommunityProgress(moduleIds: string[], signal?: AbortSignal) {
  const { data, error } = await supabase.rpc('get_my_community_progress_v1', { p_module_ids: moduleIds }).abortSignal(signal);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return data;
}

export async function setCommunityProgress(moduleId: string, completed?: boolean): Promise<void> {
  const { error } = await supabase.rpc('set_my_community_progress_v1', {
    p_module_id: moduleId, ...(completed === undefined ? {} : { p_completed: completed }),
  });
  if (error) throw new Error(getSupabaseErrorMessage(error));
}

/** SECURITY INVOKER view: grouped counts retain the caller's resource RLS. */
export async function getCourseCoverage(courseId: string, signal?: AbortSignal) {
  const { data, error } = await supabase.from('course_unit_content_coverage')
    .select('curricular_unit_id, video_count, reading_count, coverage_status')
    .eq('course_id', courseId)
    .order('curricular_unit_id')
    .abortSignal(signal);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return data ?? [];
}

export async function listUnitOutcomes(learningObjectId: string, signal?: AbortSignal): Promise<UnitOutcome[]> {
  const { data, error } = await supabase.from('learning_outcomes')
    .select('id, statement, position, metadata')
    .eq('learning_object_id', learningObjectId)
    .order('position', { nullsFirst: false })
    .order('id')
    .limit(12)
    .abortSignal(signal);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return data ?? [];
}

export async function listPublicResourceTopics(params: ResourceTopicParams, signal?: AbortSignal): Promise<ResourceTopicFacet[]> {
  const { data, error } = await supabase.rpc('list_public_resource_topics_v1', {
    p_search: params.search,
    p_language: params.language || null,
    p_object_type: params.objectType || null,
    p_area: params.area || null,
  }).abortSignal(signal);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return (data ?? []).map(row => ({ value: row.tag, count: row.item_count }));
}

export function searchPattern(search: string) {
  return `%${search.trim().replace(/[\\%_]/g, '\\$&')}%`;
}

/** Every published, active course with its count of publicly visible (active) curricular units. */
export async function listPublicCourses(signal?: AbortSignal): Promise<PublicCourse[]> {
  const catalog = await supabase.rpc('list_public_course_catalog_v1').abortSignal(signal);
  if (!catalog.error) return (catalog.data ?? []).map(({ course, unit_count }) => ({ ...course, unit_count }));
  if (catalog.error.code !== 'PGRST202') throw new Error(getSupabaseErrorMessage(catalog.error));

  // Allows the frontend to run against an older database during deployment.
  const data = await readAllPages((from, to) => supabase.from('courses').select('*, curricular_units(count)')
    .eq('published', true).eq('status', 'active').eq('curricular_units.published', true).eq('curricular_units.status', 'active')
    .order('title').order('id').range(from, to).abortSignal(signal));
  return (data ?? []).map(({ curricular_units: units, ...course }) =>
    ({ ...course, unit_count: Array.isArray(units) ? Number(units[0]?.count ?? 0) : 0 }));
}

export async function listCommunityCourses(signal?: AbortSignal) {
  const { data, error } = await supabase.from('learning_objects').select('id,slug,title,language,description,metadata,tags')
    .eq('published', true).in('status', PUBLIC_LEARNING_OBJECT_STATUSES).eq('object_type', 'collection')
    .contains('metadata', { presentation: { kind: 'community_course', layout: 'lesson_reader' } })
    .order('title').abortSignal(signal);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return data ?? [];
}

const UNIT_LIST_FIELDS = 'id, slug, title, code, ects, metadata, year, semester, position, language, courses!inner(slug, code, title, published, status)';

/** PostgREST `or()` value: quoted so commas, dots or parentheses in user search stay literal. */
function orIlike(columns: string[], search: string) {
  const value = searchPattern(search).replace(/["\\]/g, '\\$&');
  return columns.map(column => `${column}.ilike."${value}"`).join(',');
}

/** The public cultural catalogue uses the same publication and RLS boundary as other resources. */
// Dynamic JSON projection avoids recursive Supabase type expansion, as with UNIT_OUTLINE_FIELDS.
const CULTURE_FACET_FIELDS: string = 'country_codes:metadata->culture->country_codes,collection:metadata->culture->>collection_title';
export async function listCultureFacets(signal?: AbortSignal) {
  // Narrow projection; no full video records or private provenance are transferred.
  const rows = await readAllPages<{ country_codes: unknown; collection: unknown }>((from, to) =>
    supabase.from('learning_objects')
      .select(CULTURE_FACET_FIELDS)
      .in('source_type', [...CULTURE_SOURCE_TYPES]).eq('object_type', 'video')
      .eq('published', true).in('status', PUBLIC_LEARNING_OBJECT_STATUSES)
      .contains('metadata', { culture: { version: 1 } })
      .order('id').range(from, to).abortSignal(signal)
      .overrideTypes<{ country_codes: unknown; collection: unknown }[], { merge: false }>());
  return cultureFacetOptions(rows);
}

export async function listCultureResources({ page, search, theme, country, collection }: CultureParams, signal?: AbortSignal) {
  let query = supabase.from('learning_objects').select('id,slug,title,language,description,metadata,source_url', { count: 'exact' })
    .in('source_type', [...CULTURE_SOURCE_TYPES]).eq('object_type', 'video').eq('published', true).in('status', PUBLIC_LEARNING_OBJECT_STATUSES)
    .contains('metadata', { culture: { version: 1, ...(theme ? { theme } : {}), ...(country ? { country_codes: [country] } : {}), ...(collection ? { collection_title: collection } : {}) } });
  if (search.trim()) query = query.or(orIlike(['title', 'description'], search));
  const { data, error, count } = await query.order('title').order('id').range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1).abortSignal(signal);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return { items: data ?? [], total: count ?? 0 };
}

/** The editorial queue reads private provenance only through the existing editor RLS. */
export async function releaseReviewedCulturalVideo(payload: CultureReleasePayload) {
  const { data, error } = await supabase.rpc('release_reviewed_cultural_video_v1', payload);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  if (!data) throw new Error('culture_release_receipt_missing');
  return data;
}

export async function withdrawReviewedCulturalVideo(payload: CultureWithdrawalPayload) {
  const { data, error } = await supabase.rpc('withdraw_reviewed_cultural_video_v1', payload);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  if (!data) throw new Error('culture_withdrawal_receipt_missing');
  return data;
}

export async function listCultureReview(page: number, signal?: AbortSignal) {
  const { data, error, count } = await supabase.from('learning_objects')
    .select('id,slug,title,source_id,source_url,status,published,metadata,created_by,updated_at,external_sources(id,source_url,title,metadata,updated_at),youtube_videos(id,youtube_video_id,canonical_url,status,updated_at,channel_title,metadata)', { count: 'exact' })
    .eq('source_type', 'tube').eq('object_type', 'video').contains('metadata', { culture: { version: 1 } })
    .order('published').order('title').order('id').range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1).abortSignal(signal);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return { items: data ?? [], total: count ?? 0 };
}

export async function listUnits({ search, page, course, year, semester, sort = 'curriculum' }: CatalogParams, signal?: AbortSignal) {
  // Mirrors the public RLS rule: active unit inside a published, active course.
  let query = supabase.from('curricular_units')
    .select(UNIT_LIST_FIELDS, { count: 'exact' })
    .eq('published', true).eq('status', 'active').eq('courses.published', true).eq('courses.status', 'active');
  if (search.trim()) query = query.or(orIlike(['title', 'code'], search));
  if (course) query = query.eq('courses.slug', course);
  if (year) query = query.eq('year', year);
  if (semester) query = query.eq('semester', semester);
  if (sort === 'title') query = query.order('title');
  else if (sort === 'ects') query = query.order('ects', { ascending: false, nullsFirst: false }).order('title');
  else query = query.order('year', { nullsFirst: false }).order('semester', { nullsFirst: false }).order('position', { nullsFirst: false }).order('title');
  const { data, count, error } = await query.order('id').range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1).abortSignal(signal);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return { items: data, total: count ?? 0 };
}

export interface FacetOption<T extends string | number = string | number> { value: T; label: string; count: number }

function tally<T extends string | number>(map: Map<T, FacetOption<T>>, value: T | null, label: string, count = 1) {
  if (value == null) return;
  const entry = map.get(value);
  if (entry) entry.count += count;
  else map.set(value, { value, label, count });
}

type UnitFacetGroup = { course_slug: string; course_label: string; year: number | null; semester: number | null; item_count: number };

function buildUnitFacets(groups: UnitFacetGroup[]) {
  const courses = new Map<string, FacetOption<string>>();
  const years = new Map<number, FacetOption<number>>();
  const semesters = new Map<number, FacetOption<number>>();
  const semesterYears: Record<number, number[]> = {};
  let total = 0;
  for (const row of groups) {
    total += row.item_count;
    if (row.semester != null && row.year != null && !(semesterYears[row.semester] ??= []).includes(row.year)) semesterYears[row.semester].push(row.year);
    tally(courses, row.course_slug, row.course_label, row.item_count);
    tally(years, row.year, String(row.year), row.item_count);
    tally(semesters, row.semester, String(row.semester), row.item_count);
  }
  for (const values of Object.values(semesterYears)) values.sort((a, b) => a - b);
  const byValue = <T extends string | number>(map: Map<T, FacetOption<T>>) => [...map.values()].sort((a, b) => String(a.value).localeCompare(String(b.value), undefined, { numeric: true }));
  return { total, courses: byValue(courses), years: byValue(years), semesters: byValue(semesters), semesterYears };
}

/** Exact facet counts with caller RLS, without transferring every public unit. */
export async function getUnitFacets(signal?: AbortSignal) {
  const { data: groups, error: groupError } = await supabase.rpc('get_public_unit_facet_groups_v1').abortSignal(signal);
  if (!groupError) {
    if (!Array.isArray(groups)) throw new Error('Invalid curricular facet response');
    return buildUnitFacets(groups as UnitFacetGroup[]);
  }
  if (groupError.code !== 'PGRST202') throw new Error(getSupabaseErrorMessage(groupError));
  // Older database deployments only.
  const data = await readAllPages((from, to) => supabase.from('curricular_units')
    .select('year, semester, courses!inner(slug, code, title, published, status)')
    .eq('published', true).eq('status', 'active').eq('courses.published', true).eq('courses.status', 'active')
    .order('id').range(from, to).abortSignal(signal));
  return buildUnitFacets(data.map(row => ({
    course_slug: row.courses.slug, course_label: row.courses.code || row.courses.title,
    year: row.year, semester: row.semester, item_count: 1,
  })));
}

type ResourceRow = Pick<LearningObject,
  'id' | 'slug' | 'title' | 'description' | 'object_type' | 'language' | 'tags' | 'metadata' | 'source_url'>;
export interface ResourceTypeFacet { value: string; count: number }

/**
 * Public resource catalogue through one SECURITY INVOKER RPC: accent-insensitive ranked search and thematic area filtering,
 * base-language matching (pt includes pt-BR) and exact type counts for the current search,
 * language and tag (the type filter itself is excluded so every type stays reachable).
 */
export async function listResources({ search, language, page, tag, area, objectType }: CatalogParams, signal?: AbortSignal) {
  const { data, error } = await supabase.rpc('search_public_resources_v4', {
    p_search: search.trim(),
    p_language: language || undefined,
    p_object_type: objectType || undefined,
    p_tag: tag || undefined,
    p_area: area || undefined,
    p_page: page,
    p_page_size: PAGE_SIZE,
  }).abortSignal(signal);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  const payload = data as { total?: unknown; items?: unknown; types?: unknown } | null;
  if (!payload || typeof payload.total !== 'number' || !Array.isArray(payload.items) || !Array.isArray(payload.types)) {
    throw new Error('Formato de resposta de pesquisa inválido.');
  }
  return { items: payload.items as ResourceRow[], total: payload.total, types: payload.types as ResourceTypeFacet[] };
}

export async function getCatalogCounts(signal?: AbortSignal) {
  const { data, error } = await supabase.rpc('get_public_catalog_counts_v1').abortSignal(signal);
  if (!error) {
    const row = data?.[0];
    if (!row) throw new Error('Missing public catalogue counts');
    return { courses: Number(row.courses), units: Number(row.units), resources: Number(row.resources), videos: Number(row.videos) };
  }
  // Keep older database deployments compatible without hiding permission failures.
  if (error.code !== 'PGRST202') throw new Error(getSupabaseErrorMessage(error));
  return getCatalogCountsLegacy(signal);
}

async function getCatalogCountsLegacy(signal?: AbortSignal) {
  const [courses, units, resources, videos] = await Promise.all([
    supabase.from('courses').select('id', { count: 'exact', head: true })
      .eq('published', true).eq('status', 'active').abortSignal(signal),
    supabase.from('curricular_units').select('id, courses!inner(id)', { count: 'exact', head: true })
      .eq('published', true).eq('status', 'active').eq('courses.published', true).eq('courses.status', 'active').abortSignal(signal),
    supabase.from('learning_objects').select('id', { count: 'exact', head: true })
      .eq('published', true).in('status', PUBLIC_LEARNING_OBJECT_STATUSES).abortSignal(signal),
    supabase.from('learning_objects').select('id', { count: 'exact', head: true })
      .eq('object_type', 'video').eq('published', true).in('status', PUBLIC_LEARNING_OBJECT_STATUSES).abortSignal(signal),
  ]);
  for (const result of [courses, units, resources, videos]) if (result.error) throw new Error(getSupabaseErrorMessage(result.error));
  return { courses: courses.count ?? 0, units: units.count ?? 0, resources: resources.count ?? 0, videos: videos.count ?? 0 };
}

/**
 * Most frequent study topics in the public library. Uses the same curated vocabulary as the library's topic
 * filter, so bookkeeping tags (source, institution, year, format) never appear as themes on the home page.
 */
export async function listTopics(limit = 6, signal?: AbortSignal) {
  const { data, error } = await supabase.rpc('list_public_resource_topics_v1', { p_search: '' }).abortSignal(signal);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return [...(data ?? [])].sort((a, b) => b.item_count - a.item_count || a.tag.localeCompare(b.tag))
    .slice(0, limit).map(row => ({ tag: row.tag, count: row.item_count }));
}

export async function getCourse(slug: string, signal?: AbortSignal) {
  const { data, error } = await supabase.from('courses')
    .select('*, resource:learning_objects!courses_learning_object_id_fkey(*)')
    .eq('slug', slug).eq('published', true).eq('status', 'active')
    .eq('resource.published', true).in('resource.status', PUBLIC_LEARNING_OBJECT_STATUSES)
    .abortSignal(signal).maybeSingle();
  if (error) throw new Error(getSupabaseErrorMessage(error));
  if (!data) return null;
  const { resource, ...course } = data;
  return { course, resource };
}

/** Starts alongside the course header; resource counts and other sections never gate its outline. */
export async function listCourseUnits(courseSlug: string, signal?: AbortSignal) {
  const rows = await readAllPages((from, to) => supabase.from('curricular_units')
    .select('*, learning_objects(id, slug, title, published, status), courses!inner(slug)')
    .eq('courses.slug', courseSlug).eq('courses.published', true).eq('courses.status', 'active')
    .eq('published', true).eq('status', 'active')
    .order('position', { nullsFirst: false }).order('title').order('id')
    .range(from, to).abortSignal(signal));
  return rows.map(({ courses, ...unit }) => unit);
}

type UnitOutlineItem = Pick<CurricularUnit, 'id' | 'slug' | 'title' | 'code' | 'ects' | 'year' | 'semester' | 'position'> & { ects_pending: Json };
type UnitDetailRow = Pick<Course, 'id' | 'slug' | 'code' | 'title' | 'institution' | 'school' | 'degree_type' | 'metadata'> & {
  outline: UnitOutlineItem[];
  selected: (CurricularUnit & { learning_objects: Pick<LearningObject, 'id' | 'slug' | 'title' | 'published' | 'status' | 'metadata'> | null })[];
};
// A dynamic JSON-path projection avoids recursive Supabase query type expansion.
const UNIT_OUTLINE_FIELDS: string = 'id, slug, title, code, ects, ects_pending:metadata->ects_requires_fchs_confirmation, year, semester, position';

/** A public unit inside its public course, plus the course's unit outline for navigation. */
export async function getUnit(courseSlug: string, unitSlug: string, signal?: AbortSignal) {
  // Embed the narrow navigation outline and the selected full unit separately.
  // Both embeds use the same parent and caller RLS; no other full unit is transferred.
  const { data, error } = await supabase.from('courses')
    .select(`id, slug, code, title, institution, school, degree_type, metadata, outline:curricular_units(${UNIT_OUTLINE_FIELDS}), selected:curricular_units(*, learning_objects(id, slug, title, published, status, metadata))`)
    .eq('slug', courseSlug).eq('published', true).eq('status', 'active')
    .eq('outline.published', true).eq('outline.status', 'active')
    .eq('selected.published', true).eq('selected.status', 'active').eq('selected.slug', unitSlug)
    .order('year', { referencedTable: 'outline', nullsFirst: false })
    .order('semester', { referencedTable: 'outline', nullsFirst: false })
    .order('position', { referencedTable: 'outline', nullsFirst: false })
    .order('title', { referencedTable: 'outline' })
    .order('id', { referencedTable: 'outline' })
    .abortSignal(signal).maybeSingle().overrideTypes<UnitDetailRow, { merge: false }>();
  if (error) throw new Error(getSupabaseErrorMessage(error));
  if (!data) return null;
  const { outline, selected, ...course } = data;
  // Keep the original outline-based selection, including deterministic duplicate handling.
  const match = outline.find(item => item.slug === unitSlug);
  const unit = match ? selected.find(item => item.id === match.id) : undefined;
  if (!unit) return null;
  return { course, unit, outline };
}

export async function getResource(slug: string, signal?: AbortSignal) {
  const { data, error } = await supabase.from('learning_objects').select('*')
    .eq('slug', slug).eq('published', true).in('status', PUBLIC_LEARNING_OBJECT_STATUSES).abortSignal(signal).maybeSingle();
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return data;
}

export async function listEditorial(kind: ContentKind, { page, search, status, objectType }: CatalogParams, signal?: AbortSignal) {
  // Shared by the list and the per-state counts; an empty search adds no title filter.
  const scope = <Q extends { filter: (column: string, operator: string, value: string) => Q; ilike: (column: string, pattern: string) => Q }>(query: Q) => {
    let scoped = search.trim() ? query.ilike('title', searchPattern(search)) : query;
    if (objectType && kind === 'learning_objects') scoped = scoped.filter('object_type', 'eq', objectType);
    return scoped;
  };
  let query = scope(supabase.from(kind).select('*', { count: 'exact' }));
  if (status) query = query.eq('status', status);
  const [list, aggregated] = await Promise.all([
    query.order('updated_at', { ascending: false }).order('id')
      .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1).abortSignal(signal),
    supabase.rpc('get_editorial_status_counts_v1', {
      p_kind: kind,
      ...(search.trim() ? { p_title_pattern: searchPattern(search) } : {}),
      ...(objectType && kind === 'learning_objects' ? { p_object_type: objectType } : {}),
    }).abortSignal(signal),
  ]);
  if (list.error) throw new Error(getSupabaseErrorMessage(list.error));
  if (!aggregated.error) {
    const row = aggregated.data?.[0];
    if (!row) throw new Error('Missing editorial status counts');
    const statusCounts = Object.fromEntries(EDITORIAL_STATUSES.map(state => [state, Number(row[state])])) as Record<EditorialStatus, number>;
    return { items: list.data ?? [], total: list.count ?? 0, statusCounts };
  }
  // Old deployments only; permission and service failures must stay visible.
  if (aggregated.error.code !== 'PGRST202') throw new Error(getSupabaseErrorMessage(aggregated.error));
  const counts = await Promise.all(EDITORIAL_STATUSES.map(state => scope(supabase.from(kind).select('id', { count: 'exact', head: true }))
    .eq('status', state).abortSignal(signal)));
  for (const result of counts) if (result.error) throw new Error(getSupabaseErrorMessage(result.error));
  const statusCounts = Object.fromEntries(EDITORIAL_STATUSES.map((state, index) => [state, counts[index].count ?? 0])) as Record<EditorialStatus, number>;
  return { items: list.data ?? [], total: list.count ?? 0, statusCounts };
}

/** Object types in use, with counts. Editors see every row RLS allows; the public facet mirrors the catalogue filter. */
export async function getObjectTypeFacets(signal?: AbortSignal) {
  const { data: facets, error: facetError } = await supabase.rpc('get_editorial_object_type_facets_v1').abortSignal(signal);
  if (!facetError) return (facets ?? []).map(row => ({ value: row.value, count: Number(row.item_count) }));
  if (facetError.code !== 'PGRST202') throw new Error(getSupabaseErrorMessage(facetError));
  const data = await readAllPages((from, to) => supabase.from('learning_objects').select('object_type')
    .order('id').range(from, to).abortSignal(signal));
  const counts = new Map<string, number>();
  for (const { object_type } of data) counts.set(object_type, (counts.get(object_type) ?? 0) + 1);
  return [...counts].map(([value, count]) => ({ value, count })).sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
}

const VIDEO_FIELDS = 'id, slug, title, object_type, language, metadata, source_url';
const APPROVED = ['metadata->>review_status', 'eq', 'approved'] as const;

/**
 * Published videos a parent object (a curricular unit's learning object) contains, in curated order.
 * Filters repeat the public RLS rule so editors, who can read pending links, see the public sequence.
 */
export async function listContainedVideos(parentObjectId: string, signal?: AbortSignal) {
  const { data, error } = await supabase.from('learning_object_relations')
    .select(`position, child:learning_objects!learning_object_relations_child_object_id_fkey!inner(${VIDEO_FIELDS})`)
    .eq('parent_object_id', parentObjectId).eq('relation_type', 'contains').filter(...APPROVED)
    .eq('child.object_type', 'video').eq('child.published', true).in('child.status', PUBLIC_LEARNING_OBJECT_STATUSES)
    .order('position', { nullsFirst: false }).order('child_object_id').abortSignal(signal);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return data.map(row => row.child);
}

/**
 * Academic context for a public resource: the public curricular units that contain it and the
 * curated video sequence of the first one. Course and unit mirror objects resolve to their own page.
 */
export async function getResourceContext(resource: { id: string; object_type: string }, signal?: AbortSignal) {
  if (resource.object_type === 'course') {
    const { data, error } = await supabase.from('courses').select('slug')
      .eq('learning_object_id', resource.id).eq('published', true).eq('status', 'active').abortSignal(signal).maybeSingle();
    if (error) throw new Error(getSupabaseErrorMessage(error));
    return { redirect: data ? `/courses/${encodeURIComponent(data.slug)}` : null, units: [], sequence: [] };
  }
  const unitFields = 'id, slug, title, code, ects, year, semester, learning_object_id, courses!inner(slug, title, code)';
  const publicUnits = () => supabase.from('curricular_units').select(unitFields)
    .eq('published', true).eq('status', 'active').eq('courses.published', true).eq('courses.status', 'active');
  if (resource.object_type === 'curricular_unit') {
    const { data, error } = await publicUnits().eq('learning_object_id', resource.id).limit(1).abortSignal(signal);
    if (error) throw new Error(getSupabaseErrorMessage(error));
    const unit = data[0];
    return { redirect: unit ? unitPath(unit.courses.slug, unit.slug) : null, units: [], sequence: [] };
  }
  const { data: links, error } = await supabase.from('learning_object_relations').select('parent_object_id')
    .eq('child_object_id', resource.id).eq('relation_type', 'contains').filter(...APPROVED).abortSignal(signal);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  const parents = [...new Set(links.map(link => link.parent_object_id))];
  if (!parents.length) return { redirect: null, units: [], sequence: [] };
  const { data: units, error: unitError } = await publicUnits().in('learning_object_id', parents)
    .order('title').order('id').abortSignal(signal);
  if (unitError) throw new Error(getSupabaseErrorMessage(unitError));
  const primary = units.find(unit => unit.learning_object_id);
  const sequence = primary?.learning_object_id ? await listContainedVideos(primary.learning_object_id, signal) : [];
  return { redirect: null, units, sequence };
}

/**
 * Opening videos of curated unit trails, one per channel so the selection shows the range of sources.
 * Uses the same approved-and-published rule as unit sequences; course pages pick theirs from course assets.
 */
export async function listFeaturedVideos(limit = 8, signal?: AbortSignal) {
  const { data, error } = await supabase.from('learning_object_relations')
    .select(`position, child:learning_objects!learning_object_relations_child_object_id_fkey!inner(${VIDEO_FIELDS})`)
    .eq('relation_type', 'contains').filter(...APPROVED)
    .eq('child.object_type', 'video').eq('child.published', true).in('child.status', PUBLIC_LEARNING_OBJECT_STATUSES)
    .order('position', { nullsFirst: false }).order('child_object_id').limit(120).abortSignal(signal);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  const seen = new Set<string>();
  const picked: (typeof data)[number]['child'][] = [];
  for (const { child } of data) {
    const channel = videoInfo(child.metadata, child.source_url).channel ?? child.id;
    if (seen.has(channel) || seen.has(child.id)) continue;
    seen.add(channel).add(child.id);
    picked.push(child);
    if (picked.length === limit) break;
  }
  return picked;
}

/** Other published videos from the same channel, for "more from this channel". */
export async function listChannelVideos(channel: string, excludeId: string, signal?: AbortSignal) {
  const { data, error } = await supabase.from('learning_objects').select(VIDEO_FIELDS)
    .eq('object_type', 'video').eq('published', true).in('status', PUBLIC_LEARNING_OBJECT_STATUSES)
    .filter('metadata->>channel_name', 'eq', channel).neq('id', excludeId)
    .order('title').order('id').limit(4).abortSignal(signal);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return data;
}

export async function findContentOptions(kind: ContentKind, search: string, signal?: AbortSignal) {
  const { data, error } = await supabase.from(kind).select('id, title')
    .ilike('title', searchPattern(search)).order('title').order('id').limit(50).abortSignal(signal);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return data;
}

export type SaveContent =
  | { kind: 'courses'; id?: string; values: CourseInsert }
  | { kind: 'curricular_units'; id?: string; values: UnitInsert }
  | { kind: 'learning_objects'; id?: string; values: ResourceInsert };

export async function saveContent(input: SaveContent) {
  if (input.kind === 'courses') {
    const result = await (input.id
      ? supabase.from('courses').update(input.values).eq('id', input.id)
      : supabase.from('courses').insert({ ...input.values, published: false, status: 'draft', external_source: 'manual' }))
      .select('id').single();
    if (result.error) throw new Error(getSupabaseErrorMessage(result.error));
    return result.data;
  }
  if (input.kind === 'curricular_units') {
    const result = await (input.id
      ? supabase.from('curricular_units').update(input.values).eq('id', input.id)
      : supabase.from('curricular_units').insert({ ...input.values, published: false, status: 'draft', external_source: 'manual' }))
      .select('id').single();
    if (result.error) throw new Error(getSupabaseErrorMessage(result.error));
    return result.data;
  }
  const result = await (input.id
    ? supabase.from('learning_objects').update(input.values).eq('id', input.id)
    : supabase.from('learning_objects').insert({ ...input.values, published: false, status: 'draft', source_type: 'manual' }))
    .select('id').single();
  if (result.error) throw new Error(getSupabaseErrorMessage(result.error));
  return result.data;
}

export async function changePublication(kind: ContentKind, id: string, action: 'publish' | 'archive' | 'draft') {
  const values = {
    published: action === 'publish',
    status: action === 'publish' ? 'active' : action === 'archive' ? 'archived' : 'draft',
  };
  const { data, error } = await supabase.from(kind).update(values).eq('id', id).select('id').single();
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return data;
}

export async function getOverview(signal?: AbortSignal) {
  const { data, error } = await supabase.rpc('get_admin_content_overview_v1').abortSignal(signal);
  if (!error) {
    const rows = data ?? [];
    const kinds = ['courses', 'curricular_units', 'learning_objects'] as const;
    return kinds.map(kind => {
      const row = rows.find(item => item.kind === kind);
      if (!row) throw new Error('Missing administrative content overview');
      return { kind, total: Number(row.total), draft: Number(row.draft), active: Number(row.active), publishedState: Number(row.published_state), archived: Number(row.archived), published: Number(row.published) };
    });
  }
  // Support older deployments, but never mask authorization or availability errors.
  if (error.code !== 'PGRST202') throw new Error(getSupabaseErrorMessage(error));
  return getOverviewLegacy(signal);
}

async function getOverviewLegacy(signal?: AbortSignal) {
  return Promise.all((['courses', 'curricular_units', 'learning_objects'] as const).map(async (kind) => {
    const count = async (status?: string, published?: boolean) => {
      let query = supabase.from(kind).select('id', { count: 'exact', head: true });
      if (status) query = query.eq('status', status);
      if (published !== undefined) query = query.eq('published', published);
      const result = await query.abortSignal(signal);
      if (result.error) throw new Error(getSupabaseErrorMessage(result.error));
      return result.count ?? 0;
    };
    const [total, draft, active, publishedState, archived, published] = await Promise.all([
      count(), count('draft'), count('active'), count('published'), count('archived'), count(undefined, true),
    ]);
    return { kind, total, draft, active, publishedState, archived, published };
  }));
}
