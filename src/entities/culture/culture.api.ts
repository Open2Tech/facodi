import { PAGE_SIZE } from '@/entities/course/course.types';
import { CULTURE_SOURCE_TYPES, cultureFacetOptions, type CultureParams } from '@/entities/culture/culture';
import type { CultureReleasePayload } from '@/entities/culture/cultureRelease';
import type { CultureWithdrawalPayload } from '@/entities/culture/cultureWithdrawal';
import { PUBLIC_LEARNING_OBJECT_STATUSES } from '@/entities/facodi/publication';
import { readAllPages } from '@/shared/api/supabase/pagination';
import { orIlike } from '@/shared/api/supabase/search';
import { supabase } from '@/shared/api/supabase/supabaseClient';
import { getSupabaseErrorMessage } from '@/shared/api/supabase/supabaseErrors';

// Dynamic JSON projection avoids recursive Supabase type expansion.
const CULTURE_FACET_FIELDS: string = 'country_codes:metadata->culture->country_codes,collection:metadata->culture->>collection_title';
export async function listCultureFacets(signal?: AbortSignal) {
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
export async function listCultureReview(page: number, signal?: AbortSignal) {
  const { data, error, count } = await supabase.from('learning_objects')
    .select('id,slug,title,source_id,source_url,status,published,metadata,created_by,updated_at,external_sources(id,source_url,title,metadata,updated_at),youtube_videos(id,youtube_video_id,canonical_url,status,updated_at,channel_title,metadata)', { count: 'exact' })
    .eq('source_type', 'tube').eq('object_type', 'video').contains('metadata', { culture: { version: 1 } })
    .order('published').order('title').order('id').range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1).abortSignal(signal);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return { items: data ?? [], total: count ?? 0 };
}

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

const CREDIT_PROFILE = 'profile:project_profiles(id,slug,entity_kind,display_name,role_label,headline,translations)';

/** Documented credits of one work; RLS shows them only for a public work and a public profile. */
export async function listCultureWorkCredits(learningObjectId: string, signal?: AbortSignal) {
  const { data, error } = await supabase.from('learning_object_people')
    .select(`role,credit_label,source_url,sort_order,${CREDIT_PROFILE}`)
    .eq('learning_object_id', learningObjectId)
    .order('sort_order').order('role').abortSignal(signal);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return data ?? [];
}

export type CultureWorkCredit = Awaited<ReturnType<typeof listCultureWorkCredits>>[number];
export type CultureCreditProfile = NonNullable<CultureWorkCredit['profile']>;

/** Public works a person or organisation is credited in, newest credits first. */
export async function listCreditedCultureWorks(profileId: string, signal?: AbortSignal) {
  const { data, error } = await supabase.from('learning_object_people')
    .select('role,credit_label,sort_order,work:learning_objects!inner(id,slug,title,metadata,published,status)')
    .eq('profile_id', profileId)
    .eq('work.published', true).in('work.status', PUBLIC_LEARNING_OBJECT_STATUSES)
    .order('created_at', { ascending: false }).abortSignal(signal);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  const works = new Map<string, { id: string; slug: string; title: string; metadata: (typeof data)[number]['work']['metadata']; roles: { role: string; label: string | null }[] }>();
  for (const row of data ?? []) {
    const work = works.get(row.work.id) ?? { id: row.work.id, slug: row.work.slug, title: row.work.title, metadata: row.work.metadata, roles: [] };
    work.roles.push({ role: row.role, label: row.credit_label });
    works.set(work.id, work);
  }
  return [...works.values()];
}

export type CreditedCultureWork = Awaited<ReturnType<typeof listCreditedCultureWorks>>[number];
