/// <reference lib="es2021.intl" />
import type { Json } from '@/integrations/supabase/types';
import { isPublicLearningObject } from '@/entities/facodi/publication';

export const CULTURE_SOURCE_TYPES = ['tube', 'youtube'] as const;
export const CULTURE_THEMES = ['cinema', 'history', 'lusophony', 'arts', 'society'] as const;
export type CultureTheme = typeof CULTURE_THEMES[number];
export type CultureView = 'videos' | 'paths';

export function readCultureView(params: URLSearchParams): CultureView {
  return params.get('view') === 'paths' ? 'paths' : 'videos';
}

/** Only use native public sequence summaries; a cultural namespace is not a publication grant. */
export function cultureSequences<T extends { slug: string; itemCount: number }>(items: readonly T[]): T[] {
  return items.filter(item => /^cultura-percurso-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.slug)
    && Number.isSafeInteger(item.itemCount) && item.itemCount > 0);
}
export type CultureParams = { page: number; search: string; theme: CultureTheme | ''; country?: string; collection?: string };

export function cultureCountryCodes(value: unknown): string[] {
  return Array.isArray(value) ? [...new Set(value.filter((code): code is string =>
    typeof code === 'string' && /^[A-Z]{2}$/.test(code)))].sort() : [];
}

export function cultureCountryLabel(code: string, language: string) {
  try { return new Intl.DisplayNames([language], { type: 'region' }).of(code) ?? code; }
  catch { return code; }
}

export function cultureFacetOptions(rows: readonly { country_codes: unknown; collection: unknown }[]) {
  const countries = new Set<string>();
  const collections = new Set<string>();
  for (const row of rows) {
    for (const code of cultureCountryCodes(row.country_codes)) countries.add(code);
    if (typeof row.collection === 'string' && row.collection.trim() && row.collection.length <= 240)
      collections.add(row.collection);
  }
  return { countries: [...countries].sort(), collections: [...collections].sort((a,b) => a.localeCompare(b)) };
}

function record(value: Json | undefined | null): Record<string, Json | undefined> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

export function readCultureTheme(value: string | null | undefined): CultureTheme | '' {
  return CULTURE_THEMES.find(theme => theme === value) ?? '';
}

export function readCultureParams(params: URLSearchParams): CultureParams {
  const page = Number(params.get('page') ?? '1');
  const country = params.get('country') ?? '';
  const collection = params.get('collection') ?? '';
  return {
    page: Number.isSafeInteger(page) && page > 0 && page <= 10000 ? page : 1,
    search: (params.get('q') ?? '').slice(0, 120),
    theme: readCultureTheme(params.get('theme')),
    ...(/^[A-Z]{2}$/.test(country) ? { country } : {}),
    ...(collection.trim() && collection.length <= 240 ? { collection } : {}),
  };
}

export function cultureInfo(metadata: Json | null | undefined) {
  const culture = record(record(metadata).culture);
  if (culture.version !== 1) return null;
  const theme = typeof culture.theme === 'string' ? readCultureTheme(culture.theme) || null : null;
  const collection = typeof culture.collection_title === 'string' ? culture.collection_title.slice(0, 240) : null;
  const director = typeof culture.director === 'string' ? culture.director.slice(0, 240) : null;
  const year = typeof culture.production_year === 'number' && Number.isInteger(culture.production_year) && culture.production_year >= 1888 && culture.production_year <= 2100 ? culture.production_year : null;
  const playlist = typeof culture.playlist_id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(culture.playlist_id)
    ? 'https://open2.tech/playlists/' + culture.playlist_id : null;
  return { theme, collection, director, year, playlist };
}

/** Observations are factual source checks, never a proxy for an independent approval. */
export function cultureSourceEvidence(metadata: Json | null | undefined) {
  const root = record(metadata);
  const observation = record(root.provider_observation);
  const documentation = record(root.source_documentation);
  const rights = record(root.rights_observation);
  const stringValue = (value: Json | undefined) => typeof value === 'string' && value.trim() ? value.slice(0, 2048) : null;
  const external = (value: Json | undefined) => {
    const text = stringValue(value);
    if (!text) return null;
    try { const url = new URL(text); return url.protocol === 'https:' && !url.username && !url.password ? url.href : null; }
    catch { return null; }
  };
  const rightsUrl = external(rights.source_url);
  const publisherRights = rights.scope === 'publisher_project_license' && rightsUrl
    && stringValue(rights.license) && stringValue(rights.attribution)
    ? { url: rightsUrl, license: stringValue(rights.license)!, attribution: stringValue(rights.attribution)!, conditions: stringValue(rights.conditions) }
    : null;
  return {
    rights: publisherRights,
    observed: observation.method === 'youtube_oembed' && observation.outcome === 'metadata_found' && observation.http_status === 200 && !!stringValue(observation.observed_title) && !!stringValue(observation.observed_author),
    title: stringValue(observation.observed_title), author: stringValue(observation.observed_author), checkedAt: stringValue(observation.checked_at),
    publisher: external(documentation.publisher_url), additional: external(documentation.additional_url),
    license: stringValue(documentation.publisher_license_statement), sourceNotes: stringValue(root.source_notes),
  };
}

/** A publication flag alone is insufficient for a native sequence. Keep partial states explicit. */
export function culturePublicationState(object: { published: boolean; status: string; source_id: string | null; source_url: string | null },
  rows: readonly { youtube_video_id: string; canonical_url: string; status: string }[]) {
  const identity = typeof object.source_id === 'string' && /^[A-Za-z0-9_-]{11}$/.test(object.source_id)
    && object.source_url === 'https://www.youtube.com/watch?v=' + object.source_id;
  if (!identity || rows.length !== 1 || rows[0].youtube_video_id !== object.source_id || rows[0].canonical_url !== object.source_url) return 'identityMismatch';
  const video = rows[0];
  const objectPublic = isPublicLearningObject(object);
  if (object.published !== objectPublic) return 'partial';
  if (objectPublic && video.status === 'published') return 'published';
  if (objectPublic || video.status === 'published' || video.status === 'processed') return 'partial';
  return object.status === 'draft' && video.status === 'pending' ? 'draft' : 'other';
}

/**
 * Public source and rights notice, scoped to the released original reference; not a licence certification.
 * `attribution` is only a documented rights attribution; the uploading channel is the `publisher`, never the author.
 */
export function culturePublicCredit(metadata: Json | null | undefined) {
  const root = record(metadata);
  const reviewed = root.culture_release_contract === 'reviewed_video_v1';
  const ownerAuthorized = root.culture_release_contract === 'owner_authorized_reference_v1';
  if (!cultureInfo(metadata) || (!reviewed && !ownerAuthorized)
      || root.publication_scope !== 'original_youtube_reference') return null;
  const credit = record(root.culture_credit);
  const licence = reviewed && typeof credit.license === 'string' ? credit.license.trim() : null;
  const optional = (value: Json | undefined) => typeof value === 'string' && value.trim() ? value.trim() : null;
  const attribution = optional(credit.attribution);
  const publisher = optional(credit.publisher);
  if ((reviewed && (!licence || licence.length > 240)) || (!attribution && !publisher)
      || (attribution?.length ?? 0) > 2048 || (publisher?.length ?? 0) > 240
      || typeof credit.source_url !== 'string' || credit.source_url.length > 2048) return null;
  try {
    const url = new URL(credit.source_url);
    if (url.protocol !== 'https:' || url.username || url.password) return null;
    return { licence, attribution, publisher, url: url.href };
  } catch { return null; }
}

export const CULTURE_CREDIT_ROLES = ['creator', 'director', 'screenwriter', 'producer', 'performer', 'crew',
  'advisor', 'institution', 'promoter', 'distributor', 'rights_holder'] as const;
export type CultureCreditRole = typeof CULTURE_CREDIT_ROLES[number];
const LEAD_ROLES: readonly CultureCreditRole[] = ['creator', 'director', 'screenwriter', 'producer', 'performer'];
const CONTEXT_ROLES: readonly CultureCreditRole[] = ['institution', 'promoter', 'distributor', 'rights_holder'];

export type CultureCreditRow<P> = { role: string; credit_label: string | null; source_url: string; sort_order: number; profile: P | null };
export type CultureCreditEntry<P> = { profile: P; roles: { role: CultureCreditRole; label: string | null }[]; sources: string[] };

/**
 * One entry per person or organisation, keeping every documented role in source order.
 * Leads made the work; crew and advisors took part; context names the institution or programme around it.
 */
export function groupCultureCredits<P extends { id: string }>(rows: readonly CultureCreditRow<P>[]) {
  const groups = { leads: [] as CultureCreditEntry<P>[], crew: [] as CultureCreditEntry<P>[], context: [] as CultureCreditEntry<P>[] };
  const seen = new Map<string, CultureCreditEntry<P>>();
  for (const row of [...rows].sort((a, b) => a.sort_order - b.sort_order)) {
    const role = CULTURE_CREDIT_ROLES.find(known => known === row.role);
    if (!role || !row.profile) continue;
    const group = LEAD_ROLES.includes(role) ? 'leads' : CONTEXT_ROLES.includes(role) ? 'context' : 'crew';
    const key = `${group}:${row.profile.id}`;
    let entry = seen.get(key);
    if (!entry) {
      entry = { profile: row.profile, roles: [], sources: [] };
      seen.set(key, entry);
      groups[group].push(entry);
    }
    entry.roles.push({ role, label: row.credit_label?.trim() || null });
    if (!entry.sources.includes(row.source_url)) entry.sources.push(row.source_url);
  }
  return groups;
}

/** Display only recorded cultural context; a work's runtime is not its playback duration. */
export function cultureWorkFacts(metadata: Json | null | undefined) {
  const info = cultureInfo(metadata);
  if (!info) return null;
  const c = record(record(metadata).culture);
  const text = (value: Json | undefined) => typeof value === 'string' && value.trim() && value.length <= 240 ? value.trim() : null;
  const year = (value: Json | undefined) => typeof value === 'number' && Number.isInteger(value) && value >= 1888 && value <= 2100 ? value : null;
  const source = (value: Json | undefined) => {
    if (typeof value !== 'string' || value.length > 2048) return null;
    try {
      const url = new URL(value);
      return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
    } catch { return null; }
  };
  const runtimeSource = source(c.runtime_reference_source_url);
  const seconds = c.runtime_reference_seconds;
  const runtime = c.runtime_reference_scope === 'publisher_work_runtime_not_verified_youtube_duration'
    && runtimeSource && typeof seconds === 'number' && Number.isSafeInteger(seconds) && seconds > 0 && seconds <= 86400
    ? { seconds, source: runtimeSource } : null;
  const countries = cultureCountryCodes(c.country_codes);
  const studio = c.production_base_scope === 'studio_location_not_film_nationality'
    && typeof c.production_base_country_code === 'string' && /^[A-Z]{2}$/.test(c.production_base_country_code)
    ? c.production_base_country_code : null;
  return { ...info, countries, studio, company: text(c.production_company), institution: text(c.institution), exhibition: text(c.exhibition),
    workYear: year(c.work_year), publicationYear: year(c.video_publication_year), runtime };
}
