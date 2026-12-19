import { PAGE_SIZE, type LearningObject } from '@/entities/course/course.types';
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
