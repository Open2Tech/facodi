import { supabase } from '@/shared/api/supabase/supabaseClient';
import { getSupabaseErrorMessage } from '@/shared/api/supabase/supabaseErrors';
import type { Database, Json } from '@/integrations/supabase/types';
import { PUBLICATION_LOCALES, type PublicationLocale, type PublicationRole, type PublicationState } from './publication';

type PublicationRow = Database['facodi']['Tables']['publications']['Row'];
export type PublicationInsert = Database['facodi']['Tables']['publications']['Insert'];

export type PublicationSummary = Pick<PublicationRow,
  'id' | 'slug' | 'category' | 'tags' | 'original_language' | 'title' | 'summary' | 'cover_image_url' | 'cover_image_alt' |
  'published_on' | 'date_precision'> & {
  t_title: string | null; t_summary: string | null;
  credits?: { profile_id: string; role: string }[];
};

const SUMMARY_COLUMNS = 'id,slug,category,tags,original_language,title,summary,cover_image_url,cover_image_alt,published_on,date_precision';
// The locale is interpolated into a PostgREST JSON path, so it must come from the fixed list.
const translatedColumns = (locale: PublicationLocale) => {
  if (!PUBLICATION_LOCALES.includes(locale)) throw new Error(`Unsupported publication locale: ${locale}`);
  return `t_title:translations->${locale}->>title,t_summary:translations->${locale}->>summary`;
};

/** Published editions for listings: per-locale headline fields only, never article bodies. */
export async function listPublishedPublications(
  locale: PublicationLocale,
  { category, profileId, limit }: { category?: string; profileId?: string; limit?: number } = {},
): Promise<PublicationSummary[]> {
  const credits = profileId ? ',credits:publication_people!inner(profile_id,role)' : '';
  let query = supabase.from('publications')
    .select(`${SUMMARY_COLUMNS},${translatedColumns(locale)}${credits}`)
    .eq('publication_state', 'published')
    .order('published_on', { ascending: false }).order('slug');
  if (category) query = query.eq('category', category);
  if (profileId) query = query.eq('credits.profile_id', profileId);
  if (limit) query = query.limit(limit);
  const { data, error } = await query;
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return (data ?? []) as unknown as PublicationSummary[];
}

const PROFILE_COLUMNS = 'id,slug,entity_kind,relationship_kind,display_name,role_label,website_url,photo_url,translations';

/** One article with its credits and the project milestones it documents. RLS hides drafts from non-editors. */
export async function getPublication(slug: string) {
  const { data, error } = await supabase.from('publications')
    .select(`id,slug,category,tags,original_language,title,summary,body_html,cover_image_url,cover_image_alt,published_on,date_precision,
      publication_state,origin,provenance_note,sources,key_facts,historical_urls,translations,seo_title,seo_description,updated_at,
      people:publication_people(role,sort_order,profile:project_profiles(${PROFILE_COLUMNS})),
      milestones:project_milestones(slug,title,date_label,translations)`)
    .eq('slug', slug)
    .maybeSingle();
  if (error) throw new Error(getSupabaseErrorMessage(error));
  if (!data) return null;
  // Credits whose profile is not public come back without a profile; drop them.
  const people = (data.people ?? [])
    .flatMap(credit => credit.profile ? [{ role: credit.role as PublicationRole, sort_order: credit.sort_order, profile: credit.profile }] : [])
    .sort((a, b) => a.sort_order - b.sort_order);
  return { ...data, people };
}

export type PublicationDetail = NonNullable<Awaited<ReturnType<typeof getPublication>>>;
export type PublicationCredit = PublicationDetail['people'][number];

/** Individual pages exist only for published, verified people. Organisations keep their own sites. */
export async function getPublicPerson(slug: string) {
  const { data, error } = await supabase.from('project_profiles')
    .select('id,slug,entity_kind,relationship_kind,display_name,role_label,headline,description,affiliation,photo_url,links,public_source_url,translations')
    .eq('slug', slug).eq('entity_kind', 'person')
    .eq('publication_state', 'published').eq('verification_state', 'verified_public')
    .maybeSingle();
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return data;
}

export type PublicPerson = NonNullable<Awaited<ReturnType<typeof getPublicPerson>>>;

export type ProfileLink = { kind: string; url: string };
export function parseProfileLinks(value: Json): ProfileLink[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap(item => item && typeof item === 'object' && !Array.isArray(item)
    && typeof item.kind === 'string' && typeof item.url === 'string' ? [{ kind: item.kind, url: item.url }] : []);
}

// ---- Editorial management: editors only, enforced by RLS. ----

export async function listEditorPublications() {
  const { data, error } = await supabase.from('publications')
    .select(`id,slug,category,original_language,title,publication_state,published_on,origin,cover_image_url,sources,
      seo_title,seo_description,translations,updated_at,people:publication_people(count)`)
    .order('published_on', { ascending: false }).order('slug');
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return (data ?? []).map(({ people, ...row }) => ({
    ...row, people_count: (people as unknown as { count: number }[])[0]?.count ?? 0,
  }));
}

export type EditorPublicationRow = Awaited<ReturnType<typeof listEditorPublications>>[number];

export async function getEditorPublication(id: string) {
  const { data, error } = await supabase.from('publications')
    .select('*,people:publication_people(profile_id,role,sort_order)')
    .eq('id', id).single();
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return data;
}

export type EditorPublication = Awaited<ReturnType<typeof getEditorPublication>>;

/** Profiles that can be credited publicly: already published and verified. */
export async function listCreditableProfiles() {
  const { data, error } = await supabase.from('project_profiles')
    .select('id,slug,display_name,entity_kind')
    .eq('publication_state', 'published').eq('verification_state', 'verified_public')
    .order('sort_order').order('slug');
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return data ?? [];
}

export async function savePublication(id: string | null, values: PublicationInsert) {
  if (id) {
    const { error } = await supabase.from('publications').update(values).eq('id', id);
    if (error) throw new Error(getSupabaseErrorMessage(error));
    return id;
  }
  // New editorial content always starts as a manual draft.
  const { data, error } = await supabase.from('publications')
    .insert({ ...values, origin: 'manual', publication_state: 'draft' }).select('id').single();
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return data.id;
}

export async function setPublicationState(id: string, state: PublicationState) {
  const { error } = await supabase.from('publications').update({ publication_state: state }).eq('id', id);
  if (error) throw new Error(getSupabaseErrorMessage(error));
}

export type PublicationPersonInput = { profile_id: string; role: PublicationRole };

/** Applies only the difference, so an interrupted save never clears credits that were already right. */
export async function syncPublicationPeople(publicationId: string, current: PublicationPersonInput[], next: PublicationPersonInput[]) {
  const key = (item: PublicationPersonInput) => `${item.profile_id}:${item.role}`;
  const wanted = new Map(next.map((item, index) => [key(item), { ...item, sort_order: index }]));
  const removed = current.filter(item => !wanted.has(key(item)));
  const existing = new Set(current.map(key));
  const added = [...wanted.entries()].filter(([itemKey]) => !existing.has(itemKey)).map(([, item]) => item);
  for (const item of removed) {
    const { error } = await supabase.from('publication_people').delete()
      .eq('publication_id', publicationId).eq('profile_id', item.profile_id).eq('role', item.role);
    if (error) throw new Error(getSupabaseErrorMessage(error));
  }
  if (added.length) {
    const { error } = await supabase.from('publication_people')
      .insert(added.map(item => ({ ...item, publication_id: publicationId })));
    if (error) throw new Error(getSupabaseErrorMessage(error));
  }
}
