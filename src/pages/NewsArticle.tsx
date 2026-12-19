import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight } from 'lucide-react';
import * as stylex from '@stylexjs/stylex';
import { PageSeo, NoIndex } from '@/components/layout/PageSeo';
import { PageState } from '@/components/layout/PageState';
import { BackLink } from '@/components/layout/BackLink';
import { ArticleBody } from '@/components/publication/ArticleBody';
import { PublicationList } from '@/components/publication/PublicationList';
import { PublicationCover } from '@/components/publication/PublicationCover';
import { KeyFacts } from '@/components/publication/KeyFacts';
import { ProjectChronology } from '@/components/project/ProjectChronology';
import { usePublication, usePublishedPublications } from '@/features/publications/usePublications';
import type { PublicationCredit } from '@/entities/publication/publication.api';
import {
  formatPublicationDate, languageName, localizedPublication, publicationLocale, translationFor,
} from '@/entities/publication/publication';
import { projectText, useProjectDirectory } from '@/entities/project/project.api';
import { personPath, publicationMeta } from '@/shared/seo/seo';
import { safeExternalUrl } from '@/shared/lib/navigation';
import { dimensions, fonts, spacing } from '@/shared/design/constants.stylex';
import { colors } from '@/shared/design/tokens.stylex';

const styles = stylex.create({
  preview: {
    marginBottom: spacing.lg, paddingBlock: spacing.sm, paddingInline: spacing.md, backgroundColor: colors.primary,
    color: colors.primaryForeground, borderWidth: dimensions.borderThin, borderStyle: 'solid', borderColor: colors.foreground,
    fontWeight: 600,
  },
  header: {
    display: 'grid', gap: { default: spacing.lg, '@media (min-width: 1024px)': spacing.xxl },
    gridTemplateColumns: { default: 'minmax(0, 1fr)', '@media (min-width: 1024px)': 'minmax(0, 1fr) 22rem' }, alignItems: 'end',
    paddingBottom: spacing.xl, borderBottomWidth: dimensions.borderThin, borderBottomStyle: 'solid', borderBottomColor: colors.foreground,
  },
  cover: { maxWidth: { default: '28rem', '@media (min-width: 1024px)': 'none' }, aspectRatio: { default: '16 / 9', '@media (min-width: 1024px)': '4 / 3' } },
  credit: { display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', columnGap: spacing.sm, alignItems: 'center' },
  creditText: { gridColumn: 2 },
  portrait: {
    width: '2.75rem', height: '2.75rem', objectFit: 'cover', filter: 'grayscale(0.15)',
    borderWidth: dimensions.borderThin, borderStyle: 'solid', borderColor: colors.foreground,
  },
  chronology: { paddingBottom: spacing.xxl },
  title: {
    maxWidth: '24ch', fontSize: { default: '2.25rem', '@media (min-width: 640px)': '3.5rem' }, lineHeight: 1.04,
    fontWeight: 600, letterSpacing: '-0.035em', textWrap: 'balance', overflowWrap: 'anywhere',
  },
  standfirst: {
    marginTop: spacing.lg, maxWidth: '58ch', fontSize: { default: '1.1875rem', '@media (min-width: 640px)': '1.375rem' },
    lineHeight: 1.5, color: colors.mutedForeground, textWrap: 'pretty',
  },
  meta: {
    display: 'flex', flexWrap: 'wrap', columnGap: spacing.lg, rowGap: spacing.xs, marginTop: spacing.lg,
    fontFamily: fonts.mono, fontSize: '0.75rem', letterSpacing: '0.06em', textTransform: 'uppercase',
    fontVariantNumeric: 'tabular-nums', color: colors.mutedForeground,
  },
  notice: {
    marginTop: spacing.lg, maxWidth: '68ch', paddingInlineStart: spacing.md, borderInlineStartWidth: '3px',
    borderInlineStartStyle: 'solid', borderInlineStartColor: colors.brandCyan, lineHeight: 1.55,
  },
  layout: {
    display: 'grid', gap: spacing.xxl, paddingBlock: spacing.xxl,
    gridTemplateColumns: { default: 'minmax(0, 1fr)', '@media (min-width: 1024px)': 'minmax(0, 1fr) 18rem' },
    alignItems: 'start',
  },
  aside: {
    display: 'grid', gap: spacing.xl, position: { default: 'static', '@media (min-width: 1024px)': 'sticky' }, top: '6rem',
  },
  asideBlock: { borderTopWidth: dimensions.borderThin, borderTopStyle: 'solid', borderTopColor: colors.foreground, paddingTop: spacing.sm },
  asideTitle: {
    marginBottom: spacing.sm, fontFamily: fonts.mono, fontSize: '0.75rem', fontWeight: 500, letterSpacing: '0.06em',
    textTransform: 'uppercase', color: colors.mutedForeground,
  },
  creditList: { display: 'grid', gap: spacing.sm },
  creditName: { fontWeight: 600, color: colors.foreground },
  creditLink: {
    display: 'inline-flex', alignItems: 'center', gap: spacing.xxs, minHeight: '24px', fontWeight: 600, color: colors.foreground,
    textDecorationLine: 'underline', textUnderlineOffset: '4px', textDecorationColor: { default: colors.input, ':hover': colors.foreground },
  },
  creditRole: { display: 'block', fontSize: '0.875rem', color: colors.mutedForeground },
  icon: { width: '0.875rem', height: '0.875rem', flexShrink: 0 },
  sources: { display: 'grid', gap: spacing.sm, paddingInlineStart: '1.25rem', listStyleType: 'decimal', fontSize: '0.9375rem', lineHeight: 1.45 },
  sourceLink: { color: colors.foreground, textDecorationLine: 'underline', textUnderlineOffset: '3px', overflowWrap: 'anywhere' },
  small: { fontSize: '0.875rem', lineHeight: 1.5, color: colors.mutedForeground },
  tags: { display: 'flex', flexWrap: 'wrap', gap: spacing.xs },
  tag: {
    paddingBlock: '2px', paddingInline: spacing.xs, borderWidth: dimensions.borderThin, borderStyle: 'solid',
    borderColor: colors.input, fontFamily: fonts.mono, fontSize: '0.75rem',
  },
  more: { paddingBottom: spacing.xxl },
  moreTitle: { marginBottom: spacing.md, fontSize: '1.5rem', fontWeight: 600, letterSpacing: '-0.02em' },
});

const ROLE_ORDER = ['author', 'contributor', 'reviewer', 'translator', 'curator', 'maintainer', 'subject', 'institution'];

function Credit({ credit, language }: { credit: PublicationCredit; language: string }) {
  const { t } = useTranslation();
  const { profile } = credit;
  const role = projectText(profile, language, 'role_label', profile.role_label);
  const external = profile.entity_kind === 'person' ? undefined : safeExternalUrl(profile.website_url);
  const photo = profile.entity_kind === 'person' ? profile.photo_url : null;
  return <li {...stylex.props(photo ? styles.credit : null)}>
    {photo && <img src={photo} alt="" width={44} height={44} loading="lazy" decoding="async" {...stylex.props(styles.portrait)} />}
    <span {...stylex.props(photo ? styles.creditText : null)}>
      {profile.entity_kind === 'person'
        ? <Link to={personPath(profile.slug)} {...stylex.props(styles.creditLink)}>{profile.display_name}</Link>
        : external
          ? <a href={external} target="_blank" rel="noopener noreferrer" {...stylex.props(styles.creditLink)}>
            {profile.display_name}<ArrowUpRight aria-hidden="true" {...stylex.props(styles.icon)} /><span className="sr-only">{t('common.opensInNewTab')}</span>
          </a>
          : <span {...stylex.props(styles.creditName)}>{profile.display_name}</span>}
      <span {...stylex.props(styles.creditRole)}>{t(`news.roles.${credit.role}`)} · {role}</span>
    </span>
  </li>;
}

export default function NewsArticle() {
  const { slug = '' } = useParams();
  const { t, i18n } = useTranslation();
  const query = usePublication(slug);
  const more = usePublishedPublications({ limit: 4, enabled: !!query.data });
  const directory = useProjectDirectory();
  if (query.isPending) return <PageState loading />;
  if (query.error) return <PageState title={t('common.error')} description={query.error.message} retry={() => void query.refetch()} />;
  const publication = query.data;
  if (!publication) return <><NoIndex /><PageState title={t('common.notFound')} description={t('common.notFoundDescription')} /></>;

  const locale = publicationLocale(i18n.language);
  const text = localizedPublication(publication, translationFor(publication.translations, locale), locale);
  const lang = text.language === locale ? undefined : text.language;
  const published = publication.publication_state === 'published';
  const credits = [...publication.people].sort((a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role));
  const people = credits.filter(credit => credit.role !== 'institution');
  const institutions = credits.filter(credit => credit.role === 'institution');
  const date = formatPublicationDate(publication.published_on, publication.date_precision, i18n.language);
  const others = (more.data ?? []).filter(item => item.slug !== publication.slug).slice(0, 3);
  const meta = publicationMeta({
    ...publication, title: text.title, summary: text.summary, language: text.language,
    seo_title: text.language === publication.original_language ? publication.seo_title : null,
    seo_description: text.language === publication.original_language ? publication.seo_description : null,
    cover: publication.cover_image_url ? { url: publication.cover_image_url, alt: publication.cover_image_alt } : null,
    people: credits.map(credit => ({
      name: credit.profile.display_name, role: credit.role, kind: credit.profile.entity_kind,
      path: credit.profile.entity_kind === 'person' ? personPath(credit.profile.slug) : null, url: credit.profile.website_url,
    })),
    noindex: !published,
  }, { news: t('news.title') });

  return <article>
    <PageSeo {...meta} />
    <BackLink to="/news">{t('news.title')}</BackLink>
    {!published && <p role="status" {...stylex.props(styles.preview)}>{t('news.preview', { state: t(`editorPublications.states.${publication.publication_state}`) })}</p>}
    <header {...stylex.props(styles.header)}>
      <div>
        <h1 lang={lang} {...stylex.props(styles.title)}>{text.title}</h1>
        <p lang={lang} {...stylex.props(styles.standfirst)}>{text.summary}</p>
        <p {...stylex.props(styles.meta)}>
          <time dateTime={publication.published_on}>{date}</time>
          <span>{t(`news.categories.${publication.category}`)}</span>
          {lang && <span>{languageName(text.language, i18n.language)}</span>}
        </p>
        {text.fallback && <p {...stylex.props(styles.notice)}>
          {t('news.fallback', { language: languageName(text.language, i18n.language) })}
        </p>}
      </div>
      <PublicationCover slug={publication.slug} category={publication.category} xstyle={styles.cover} eager
        image={{ url: publication.cover_image_url, alt: publication.cover_image_alt }} />
    </header>
    <KeyFacts facts={text.keyFacts} sources={text.sources} lang={text.keyFactsLanguage === locale ? undefined : text.keyFactsLanguage} />

    <div {...stylex.props(styles.layout)}>
      <ArticleBody html={text.bodyHtml} lang={lang} />
      <aside aria-label={t('news.details')} {...stylex.props(styles.aside)}>
        {!!people.length && <section {...stylex.props(styles.asideBlock)}>
          <h2 {...stylex.props(styles.asideTitle)}>{t('news.people')}</h2>
          <ul {...stylex.props(styles.creditList)}>
            {people.map(credit => <Credit key={`${credit.role}-${credit.profile.id}`} credit={credit} language={i18n.language} />)}
          </ul>
        </section>}
        {!!institutions.length && <section {...stylex.props(styles.asideBlock)}>
          <h2 {...stylex.props(styles.asideTitle)}>{t('news.institutions')}</h2>
          <ul {...stylex.props(styles.creditList)}>
            {institutions.map(credit => <Credit key={credit.profile.id} credit={credit} language={i18n.language} />)}
          </ul>
        </section>}
        {!!text.sources.length && <section {...stylex.props(styles.asideBlock)}>
          <h2 {...stylex.props(styles.asideTitle)}>{t('news.sources')}</h2>
          <ol {...stylex.props(styles.sources)}>
            {text.sources.map(source => {
              const href = source.url.startsWith('/') ? source.url : safeExternalUrl(source.url);
              return <li key={source.url}>
                {!href ? source.label : source.url.startsWith('/')
                  ? <Link to={href} {...stylex.props(styles.sourceLink)}>{source.label}</Link>
                  : <a href={href} target="_blank" rel="noopener noreferrer" {...stylex.props(styles.sourceLink)}>
                    {source.label}<span className="sr-only">{t('common.opensInNewTab')}</span>
                  </a>}
              </li>;
            })}
          </ol>
        </section>}
        {!!publication.tags?.length && <section {...stylex.props(styles.asideBlock)}>
          <h2 {...stylex.props(styles.asideTitle)}>{t('news.tags')}</h2>
          <ul {...stylex.props(styles.tags)}>{publication.tags.map(tag => <li key={tag} {...stylex.props(styles.tag)}>{tag}</li>)}</ul>
        </section>}
        {publication.origin === 'recovered' && <section {...stylex.props(styles.asideBlock)}>
          <h2 {...stylex.props(styles.asideTitle)}>{t('news.provenance')}</h2>
          <p {...stylex.props(styles.small)}>{publication.provenance_note || t('news.recovered')}</p>
        </section>}
      </aside>
    </div>

    {!!publication.milestones.length && !!directory.data?.milestones.length && <section aria-labelledby="chronology" {...stylex.props(styles.chronology)}>
      <h2 id="chronology" {...stylex.props(styles.moreTitle)}>{t('news.chronology')}</h2>
      <ProjectChronology milestones={directory.data.milestones} currentSlug={publication.slug} labelledBy="chronology" />
    </section>}

    {!!others.length && <section aria-labelledby="more-news" {...stylex.props(styles.more)}>
      <h2 id="more-news" {...stylex.props(styles.moreTitle)}>{t('news.more')}</h2>
      <PublicationList items={others} compact />
    </section>}
  </article>;
}
