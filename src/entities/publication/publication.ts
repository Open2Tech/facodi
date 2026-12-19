import type { Json } from '@/integrations/supabase/types';
import { safeExternalUrl } from '@/shared/lib/navigation';
import type { PublicationFormValues } from '@/shared/lib/validation';

export const PUBLICATION_LOCALES = ['pt', 'en', 'es', 'fr'] as const;
export type PublicationLocale = typeof PUBLICATION_LOCALES[number];
export const PUBLICATION_CATEGORIES = ['update', 'milestone', 'event', 'partnership', 'initiative', 'story', 'announcement'] as const;
export type PublicationCategory = typeof PUBLICATION_CATEGORIES[number];
export const PUBLICATION_ROLES = ['author', 'contributor', 'reviewer', 'translator', 'curator', 'maintainer', 'subject', 'institution'] as const;
export type PublicationRole = typeof PUBLICATION_ROLES[number];
export const PUBLICATION_STATES = ['draft', 'published', 'archived'] as const;
export type PublicationState = typeof PUBLICATION_STATES[number];
export const DATE_PRECISIONS = ['day', 'month', 'year'] as const;

export type PublicationSource = { label: string; url: string };
export type PublicationTranslation = {
  title?: string | null; summary?: string | null; body_html?: string | null; sources?: Json; key_facts?: Json;
};
export type PublicationFact = { value: string; label: string; source: string | null };

export function publicationLocale(language: string): PublicationLocale {
  const locale = language.split(/[-_]/)[0].toLowerCase();
  return (PUBLICATION_LOCALES as readonly string[]).includes(locale) ? locale as PublicationLocale : 'pt';
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

/** Only labelled HTTP(S) references or site-relative paths survive; malformed entries are dropped. */
export function parseSources(value: unknown): PublicationSource[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap(item => {
    if (!isRecord(item) || typeof item.label !== 'string' || typeof item.url !== 'string' || !item.label.trim()) return [];
    const url = item.url.startsWith('/') && !item.url.startsWith('//') ? item.url : safeExternalUrl(item.url);
    return url ? [{ label: item.label.trim(), url }] : [];
  });
}

/** Sourced figures; a fact without a value or label is dropped, a malformed source is shown unsourced. */
export function parseKeyFacts(value: unknown): PublicationFact[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap(item => {
    if (!isRecord(item) || typeof item.value !== 'string' || typeof item.label !== 'string') return [];
    if (!item.value.trim() || !item.label.trim()) return [];
    const source = typeof item.source === 'string' ? safeExternalUrl(item.source) : null;
    return [{ value: item.value.trim(), label: item.label.trim(), source: source ?? null }];
  });
}

export function translationFor(translations: Json | null | undefined, locale: PublicationLocale): PublicationTranslation | null {
  if (!isRecord(translations)) return null;
  const entry = translations[locale];
  return isRecord(entry) ? entry as PublicationTranslation : null;
}

const filled = (value: unknown): value is string => typeof value === 'string' && !!value.trim();

/**
 * Editorial text in the visitor's language. The original edition is used as-is; a translation is
 * used only when it has its own title. Otherwise the original is shown with `fallback` set, so the
 * page can say which language the reader is looking at instead of pretending it was translated.
 */
export function localizedPublication(
  publication: {
    original_language: string; title: string; summary: string; body_html?: string | null; sources?: Json; key_facts?: Json;
  },
  translation: PublicationTranslation | null,
  locale: PublicationLocale,
) {
  const original = publication.original_language;
  const useTranslation = locale !== original && !!translation && filled(translation.title);
  const translatedSources = useTranslation ? parseSources(translation?.sources) : [];
  const translatedFacts = useTranslation ? parseKeyFacts(translation?.key_facts) : [];
  return {
    language: useTranslation ? locale : original,
    fallback: locale !== original && !useTranslation,
    title: useTranslation ? translation!.title! : publication.title,
    summary: useTranslation && filled(translation?.summary) ? translation!.summary! : publication.summary,
    bodyHtml: useTranslation && filled(translation?.body_html) ? translation!.body_html! : publication.body_html ?? '',
    sources: translatedSources.length ? translatedSources : parseSources(publication.sources),
    keyFacts: translatedFacts.length ? translatedFacts : parseKeyFacts(publication.key_facts),
    // Untranslated figures keep their original labels, so they carry their own language.
    keyFactsLanguage: translatedFacts.length ? locale : original,
  };
}

/** Dates are calendar days; precision hides the parts the source does not establish. */
export function formatPublicationDate(date: string, precision: string, language: string) {
  const parsed = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return date;
  const options: Intl.DateTimeFormatOptions = precision === 'year'
    ? { year: 'numeric' }
    : precision === 'month' ? { month: 'long', year: 'numeric' } : { day: 'numeric', month: 'long', year: 'numeric' };
  return new Intl.DateTimeFormat(language, { ...options, timeZone: 'UTC' }).format(parsed);
}

export function languageName(code: string, inLanguage: string) {
  try {
    return new Intl.DisplayNames([inLanguage], { type: 'language' }).of(code) ?? code;
  } catch {
    return code;
  }
}

export type PublicationGap = 'translation' | 'cover' | 'sources' | 'seo' | 'people';

/** Editorial checklist; none of these block publication, they tell the editor what is still thin. */
export function publicationGaps(publication: {
  original_language: string; translations: Json; cover_image_url: string | null; sources: Json;
  seo_title: string | null; seo_description: string | null; people_count: number;
}): PublicationGap[] {
  const counterpart: PublicationLocale = publication.original_language === 'en' ? 'pt' : 'en';
  const gaps: PublicationGap[] = [];
  if (!filled(translationFor(publication.translations, counterpart)?.title)) gaps.push('translation');
  if (!publication.cover_image_url) gaps.push('cover');
  if (!parseSources(publication.sources).length) gaps.push('sources');
  if (!publication.seo_title && !publication.seo_description) gaps.push('seo');
  if (!publication.people_count) gaps.push('people');
  return gaps;
}

export function sourcesToLines(value: unknown) {
  return parseSources(value).map(source => `${source.label} | ${source.url}`).join('\n');
}

export function linesToSources(text: string): PublicationSource[] {
  return parseSources(text.split('\n').flatMap(line => {
    const at = line.lastIndexOf('|');
    return at > 0 ? [{ label: line.slice(0, at).trim(), url: line.slice(at + 1).trim() }] : [];
  }));
}

export function factsToLines(value: unknown) {
  return parseKeyFacts(value).map(fact => [fact.value, fact.label, fact.source].filter(Boolean).join(' | ')).join('\n');
}

/** One figure per line as `value | label` or `value | label | https://source`. */
export function linesToFacts(text: string): PublicationFact[] {
  return parseKeyFacts(text.split('\n').flatMap(line => {
    const parts = line.split('|').map(part => part.trim());
    if (parts.length < 2) return [];
    const source = parts.length > 2 && /^https?:\/\//i.test(parts[parts.length - 1]) ? parts.pop()! : null;
    return [{ value: parts[0], label: parts.slice(1).join(' | '), source }];
  }));
}

type EditablePublication = {
  slug: string; category: string; original_language: string; title: string; summary: string; body_html: string;
  published_on: string; date_precision: string; cover_image_url: string | null; cover_image_alt: string | null;
  tags: string[]; sources: Json; key_facts?: Json; seo_title: string | null; seo_description: string | null; translations: Json;
  people?: { profile_id: string; role: string; sort_order: number }[];
};

const emptyTranslation = { title: '', summary: '', body_html: '' };

export function publicationFormDefaults(row: EditablePublication | null, today: string): PublicationFormValues {
  const translation = (locale: PublicationLocale) => {
    const value = row ? translationFor(row.translations, locale) : null;
    return { title: value?.title ?? '', summary: value?.summary ?? '', body_html: value?.body_html ?? '' };
  };
  return {
    slug: row?.slug ?? '', category: (row?.category ?? 'update') as PublicationCategory,
    original_language: (row?.original_language ?? 'pt') as PublicationLocale,
    title: row?.title ?? '', summary: row?.summary ?? '', body_html: row?.body_html ?? '',
    published_on: row?.published_on ?? today, date_precision: (row?.date_precision ?? 'day') as PublicationFormValues['date_precision'],
    cover_image_url: row?.cover_image_url ?? '', cover_image_alt: row?.cover_image_alt ?? '',
    tags: row?.tags.join(', ') ?? '', sources: row ? sourcesToLines(row.sources) : '',
    key_facts: row ? factsToLines(row.key_facts) : '',
    seo_title: row?.seo_title ?? '', seo_description: row?.seo_description ?? '',
    translations: row
      ? { pt: translation('pt'), en: translation('en'), es: translation('es'), fr: translation('fr') }
      : { pt: emptyTranslation, en: emptyTranslation, es: emptyTranslation, fr: emptyTranslation },
    people: [...(row?.people ?? [])].sort((a, b) => a.sort_order - b.sort_order)
      .map(person => ({ profile_id: person.profile_id, role: person.role as PublicationRole })),
  };
}

/**
 * Form values back to columns. Existing per-locale fields the form does not edit (sources,
 * key facts, provenance) are kept, and the original language never carries a translation of itself.
 */
export function publicationFormToRow(values: PublicationFormValues, previous: Json | null) {
  const translations: Record<string, Record<string, unknown>> = {};
  for (const locale of PUBLICATION_LOCALES) {
    if (locale === values.original_language) continue;
    const old = isRecord(previous) && isRecord(previous[locale]) ? previous[locale] as Record<string, unknown> : {};
    const edit = values.translations[locale];
    if (!edit.title.trim()) continue;
    translations[locale] = { ...old, title: edit.title.trim(), summary: edit.summary.trim(), body_html: edit.body_html };
  }
  const blank = (value: string) => value.trim() || null;
  return {
    slug: values.slug.trim(), category: values.category, original_language: values.original_language,
    title: values.title.trim(), summary: values.summary.trim(), body_html: values.body_html,
    published_on: values.published_on, date_precision: values.date_precision,
    cover_image_url: blank(values.cover_image_url), cover_image_alt: blank(values.cover_image_alt),
    tags: [...new Set(values.tags.split(',').map(tag => tag.trim().toLowerCase()).filter(Boolean))],
    sources: linesToSources(values.sources) as unknown as Json,
    key_facts: linesToFacts(values.key_facts) as unknown as Json,
    seo_title: blank(values.seo_title), seo_description: blank(values.seo_description),
    translations: translations as Json,
  };
}
