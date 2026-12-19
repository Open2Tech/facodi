import { z } from 'zod';
import { unitPath } from '@/entities/course/course.paths';
import { PAGE_SIZE, type LearningObject } from '@/entities/course/course.types';
import { videoInfo } from '@/entities/course/video';
import { PUBLIC_LEARNING_OBJECT_STATUSES } from '@/entities/facodi/publication';
import { supabase } from '@/shared/api/supabase/supabaseClient';
import { getSupabaseErrorMessage } from '@/shared/api/supabase/supabaseErrors';

export interface ResourceSearchParams {
  search: string;
  language: string;
  page: number;
  tag?: string;
  area?: string;
  objectType?: string;
}

export interface ResourceTopicParams {
  search: string;
  language: string;
  objectType: string;
  area: string;
}

export type ResourceFacet = { value: string; count: number };

type ResourceRow = Pick<LearningObject,
  'id' | 'slug' | 'title' | 'description' | 'object_type' | 'language' | 'tags' | 'metadata' | 'source_url'>;

/** Public catalogue with ranked search and counts that exclude the selected type filter. */
export async function listResources({ search, language, page, tag, area, objectType }: ResourceSearchParams, signal?: AbortSignal) {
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
  if (!data || typeof data !== 'object' || Array.isArray(data) ||
      typeof data.total !== 'number' || !Array.isArray(data.items) || !Array.isArray(data.types)) {
    throw new Error('Formato de resposta de pesquisa inválido.');
  }
  return { items: data.items as ResourceRow[], total: data.total, types: data.types as ResourceFacet[] };
}

export async function listPublicResourceTopics(params: ResourceTopicParams, signal?: AbortSignal): Promise<ResourceFacet[]> {
  const { data, error } = await supabase.rpc('list_public_resource_topics_v1', {
    p_search: params.search,
    p_language: params.language || null,
    p_object_type: params.objectType || null,
    p_area: params.area || null,
  }).abortSignal(signal);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return data.map(row => ({ value: row.tag, count: row.item_count }));
}

export async function getResource(slug: string, signal?: AbortSignal) {
  const { data, error } = await supabase.from('learning_objects').select('*')
    .eq('slug', slug).eq('published', true).in('status', PUBLIC_LEARNING_OBJECT_STATUSES).abortSignal(signal).maybeSingle();
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return data;
}

const videoStudyReflectionSchema = z.object({
  guiding_question: z.string(),
  practice_activity: z.string(),
  editorial_playlists: z.array(z.object({ playlist_slug: z.string(), playlist_title: z.string() })),
});

export async function getVideoStudyReflection(youtubeId: string, signal?: AbortSignal) {
  const { data, error } = await supabase.rpc('get_public_video_study_reflection_v1', {
    p_youtube_id: youtubeId,
  }).abortSignal(signal);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return z.array(videoStudyReflectionSchema).max(1).parse(data)[0] ?? null;
}

const VIDEO_FIELDS = 'id, slug, title, object_type, language, metadata, source_url';
const APPROVED = ['metadata->>review_status', 'eq', 'approved'] as const;

const resourceContextSchema = z.object({
  units: z.array(z.object({
    id: z.string(),
    slug: z.string().nullable(),
    title: z.string(),
    code: z.string().nullable(),
    ects: z.number().nullable(),
    year: z.number().nullable(),
    semester: z.number().nullable(),
    learning_object_id: z.string(),
    courses: z.object({ slug: z.string(), title: z.string(), code: z.string().nullable() }),
  })),
  trail: z.object({
    total: z.number().int().nonnegative(),
    position: z.number().int().nonnegative().nullable(),
    start: z.number().int().nonnegative(),
    items: z.array(z.object({ id: z.string(), slug: z.string(), title: z.string(), metadata: z.json() })),
  }),
});

function approvedVideoRelations() {
  return supabase.from('learning_object_relations')
    .select(`position, child:learning_objects!learning_object_relations_child_object_id_fkey!inner(${VIDEO_FIELDS})`)
    .eq('relation_type', 'contains').filter(...APPROVED)
    .eq('child.object_type', 'video').eq('child.published', true).in('child.status', PUBLIC_LEARNING_OBJECT_STATUSES)
    .order('position', { nullsFirst: false }).order('child_object_id');
}

/** Public trails exclude pending links even for editors who can read them. */
export async function listContainedVideos(parentObjectId: string, signal?: AbortSignal) {
  const { data, error } = await approvedVideoRelations().eq('parent_object_id', parentObjectId).abortSignal(signal);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return data.map(row => row.child);
}

const EMPTY_TRAIL = { total: 0, position: null, start: 0, items: [] };

/** Public units containing a resource and the window of its first unit's curated trail around it. */
export async function getResourceContext(resource: Pick<LearningObject, 'id' | 'object_type'>, signal?: AbortSignal) {
  if (resource.object_type === 'course') {
    const { data, error } = await supabase.from('courses').select('slug')
      .eq('learning_object_id', resource.id).eq('published', true).eq('status', 'active').abortSignal(signal).maybeSingle();
    if (error) throw new Error(getSupabaseErrorMessage(error));
    return { redirect: data ? `/courses/${encodeURIComponent(data.slug)}` : null, units: [], trail: EMPTY_TRAIL };
  }
  if (resource.object_type === 'curricular_unit') {
    const { data, error } = await supabase.from('curricular_units').select('slug, courses!inner(slug)')
      .eq('published', true).eq('status', 'active').eq('courses.published', true).eq('courses.status', 'active')
      .eq('learning_object_id', resource.id).limit(1).abortSignal(signal);
    if (error) throw new Error(getSupabaseErrorMessage(error));
    const unit = data[0];
    return { redirect: unit ? unitPath(unit.courses.slug, unit.slug) : null, units: [], trail: EMPTY_TRAIL };
  }
  const { data, error } = await supabase.rpc('get_public_resource_context_v2', {
    p_resource_id: resource.id,
  }).abortSignal(signal);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return { redirect: null, ...resourceContextSchema.parse(data) };
}

/** Opening videos of curated unit trails, one per channel. */
export async function listFeaturedVideos(limit = 8, signal?: AbortSignal) {
  const { data, error } = await approvedVideoRelations().limit(120).abortSignal(signal);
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

export async function listChannelVideos(channel: string, excludeId: string, signal?: AbortSignal) {
  const { data, error } = await supabase.from('learning_objects').select(VIDEO_FIELDS)
    .eq('object_type', 'video').eq('published', true).in('status', PUBLIC_LEARNING_OBJECT_STATUSES)
    .filter('metadata->>channel_name', 'eq', channel).neq('id', excludeId)
    .order('title').order('id').limit(4).abortSignal(signal);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return data;
}
