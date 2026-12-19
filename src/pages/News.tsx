import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Rss } from 'lucide-react';
import * as stylex from '@stylexjs/stylex';
import { StaticPageSeo } from '@/components/layout/StaticPageSeo';
import { PageState } from '@/components/layout/PageState';
import { FacetGroup } from '@/components/catalog/FacetFilters';
import { PublicationList } from '@/components/publication/PublicationList';
import { PublicationCover } from '@/components/publication/PublicationCover';
import { Button } from '@/components/ui/button';
import { usePublishedPublications } from '@/features/publications/usePublications';
import { formatPublicationDate, localizedPublication, publicationLocale, PUBLICATION_CATEGORIES } from '@/entities/publication/publication';
import { NEWS_FEED_PATH, newsPath } from '@/shared/seo/seo';
import { dimensions, fonts, spacing } from '@/shared/design/constants.stylex';
import { colors } from '@/shared/design/tokens.stylex';

const styles = stylex.create({
  header: {
    display: 'grid', gap: spacing.xl, alignItems: 'end',
    gridTemplateColumns: { default: '1fr', '@media (min-width: 1024px)': 'minmax(0, 1.4fr) minmax(0, 1fr)' },
    borderTopWidth: '4px', borderTopStyle: 'solid', borderTopColor: colors.brandCyan,
    borderBottomWidth: dimensions.borderThin, borderBottomStyle: 'solid', borderBottomColor: colors.foreground,
    paddingTop: spacing.lg, paddingBottom: spacing.xxl,
  },
  title: {
    maxWidth: '48rem', fontSize: { default: '2.5rem', '@media (min-width: 640px)': '4rem' }, lineHeight: 1.02,
    fontWeight: 600, letterSpacing: '-0.035em', textWrap: 'balance', overflowWrap: 'anywhere',
  },
  lead: { maxWidth: '60ch', fontSize: '1.125rem', lineHeight: 1.6, color: colors.mutedForeground },
  feed: {
    display: 'inline-flex', alignItems: 'center', gap: spacing.xs, marginTop: spacing.md, minHeight: dimensions.touch,
    fontFamily: fonts.mono, fontSize: '0.8125rem', fontWeight: 500, color: colors.foreground,
    textDecorationLine: 'underline', textUnderlineOffset: '4px',
  },
  feedIcon: { width: '1rem', height: '1rem' },
  filters: { paddingBlock: spacing.lg },
  story: {
    display: 'grid', gap: spacing.lg, paddingBlock: { default: spacing.xl, '@media (min-width: 640px)': spacing.xxl },
    gridTemplateColumns: { default: '1fr', '@media (min-width: 1024px)': '11rem minmax(0, 1fr) minmax(18rem, 26rem)' },
    alignItems: 'start',
    borderBottomWidth: dimensions.borderThin, borderBottomStyle: 'solid', borderBottomColor: colors.foreground,
  },
  storyCover: { order: { default: -1, '@media (min-width: 1024px)': 0 }, maxWidth: { default: '30rem', '@media (min-width: 1024px)': 'none' }, aspectRatio: { default: '16 / 9', '@media (min-width: 1024px)': '4 / 3' } },
  storyMeta: {
    display: 'flex', flexDirection: { default: 'row', '@media (min-width: 1024px)': 'column' }, flexWrap: 'wrap',
    columnGap: spacing.sm, rowGap: spacing.xxs, fontFamily: fonts.mono, fontSize: '0.75rem', letterSpacing: '0.06em',
    textTransform: 'uppercase', fontVariantNumeric: 'tabular-nums', color: colors.mutedForeground,
  },
  storyTitle: {
    maxWidth: '22ch', fontSize: { default: '2rem', '@media (min-width: 640px)': '3.25rem' }, lineHeight: 1.05,
    fontWeight: 600, letterSpacing: '-0.03em', textWrap: 'balance', overflowWrap: 'anywhere',
  },
  storyLink: { color: 'inherit', textDecorationLine: { default: 'none', ':hover': 'underline' }, textUnderlineOffset: '6px', textDecorationThickness: '2px' },
  storySummary: { marginTop: spacing.md, maxWidth: '60ch', fontSize: '1.25rem', lineHeight: 1.5 },
  storyAction: { marginTop: spacing.lg },
  archive: { paddingBlock: spacing.xxl },
  archiveTitle: { marginBottom: spacing.lg, fontSize: '1.75rem', fontWeight: 600, letterSpacing: '-0.02em' },
  year: {
    display: 'grid', gap: spacing.md, marginBottom: spacing.xl,
    gridTemplateColumns: { default: '1fr', '@media (min-width: 1024px)': '6rem minmax(0, 1fr)' },
  },
  yearLabel: {
    alignSelf: 'start', position: { default: 'static', '@media (min-width: 1024px)': 'sticky' }, top: '6rem',
    fontFamily: fonts.mono, fontSize: '1.5rem', fontWeight: 500, fontVariantNumeric: 'tabular-nums',
  },
});

export default function News() {
  const { t, i18n } = useTranslation();
  const [params, setParams] = useSearchParams();
  const query = usePublishedPublications();
  const items = useMemo(() => query.data ?? [], [query.data]);
  const category = PUBLICATION_CATEGORIES.find(value => value === params.get('category')) ?? '';
  const visible = category ? items.filter(item => item.category === category) : items;
  const [lead, ...rest] = visible;
  const facets = PUBLICATION_CATEGORIES
    .map(value => ({ value, label: t(`news.categories.${value}`), count: items.filter(item => item.category === value).length }))
    .filter(facet => facet.count);
  const years = [...new Set(rest.map(item => item.published_on.slice(0, 4)))];
  const locale = publicationLocale(i18n.language);
  const leadText = lead ? localizedPublication(lead, { title: lead.t_title, summary: lead.t_summary }, locale) : null;
  const leadLang = leadText && leadText.language !== locale ? leadText.language : undefined;

  const selectCategory = (value: string) => setParams(current => {
    const next = new URLSearchParams(current);
    if (value) next.set('category', value); else next.delete('category');
    return next;
  }, { replace: true });

  return <article>
    <StaticPageSeo path="/news" />
    <header {...stylex.props(styles.header)}>
      <h1 {...stylex.props(styles.title)}>{t('news.title')}</h1>
      <div>
        <p {...stylex.props(styles.lead)}>{t('news.description')}</p>
        <a href={NEWS_FEED_PATH} type="application/rss+xml" {...stylex.props(styles.feed)}>
          <Rss aria-hidden="true" {...stylex.props(styles.feedIcon)} />{t('news.feed')}
        </a>
      </div>
    </header>

    {query.isPending ? <PageState loading level="h2" />
      : query.error ? <PageState level="h2" title={t('news.error')} description={query.error.message} retry={() => void query.refetch()} />
      : !items.length ? <PageState level="h2" title={t('news.empty')} description={t('news.emptyDescription')} />
      : <>
        {facets.length > 1 && <div {...stylex.props(styles.filters)}>
          <FacetGroup title={t('news.filter')} options={facets} value={category} onChange={selectCategory}
            allLabel={t('news.allCategories')} allCount={items.length} scroll />
        </div>}

        {lead && leadText && <section aria-labelledby="lead-story" {...stylex.props(styles.story)}>
          <p {...stylex.props(styles.storyMeta)}>
            <time dateTime={lead.published_on}>{formatPublicationDate(lead.published_on, lead.date_precision, i18n.language)}</time>
            <span>{t(`news.categories.${lead.category}`)}</span>
          </p>
          <div>
            <h2 id="lead-story" lang={leadLang} {...stylex.props(styles.storyTitle)}>
              <Link to={newsPath(lead.slug)} {...stylex.props(styles.storyLink)}>{leadText.title}</Link>
            </h2>
            <p lang={leadLang} {...stylex.props(styles.storySummary)}>{leadText.summary}</p>
            <Button asChild layout="contextual" xstyle={styles.storyAction}>
              <Link to={newsPath(lead.slug)} aria-label={`${t('news.read')}: ${leadText.title}`}>{t('news.read')}<ArrowRight aria-hidden="true" /></Link>
            </Button>
          </div>
          <PublicationCover slug={lead.slug} category={lead.category} xstyle={styles.storyCover} eager
            image={{ url: lead.cover_image_url, alt: lead.cover_image_alt }} />
        </section>}

        {!!rest.length && <section aria-labelledby="news-archive" {...stylex.props(styles.archive)}>
          <h2 id="news-archive" {...stylex.props(styles.archiveTitle)}>{t('news.archive')}</h2>
          {years.map(year => <div key={year} {...stylex.props(styles.year)}>
            <h3 {...stylex.props(styles.yearLabel)}>{year}</h3>
            <PublicationList items={rest.filter(item => item.published_on.startsWith(year))} level="h4" />
          </div>)}
        </section>}
      </>}
  </article>;
}
