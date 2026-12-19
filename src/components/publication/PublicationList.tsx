import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight } from 'lucide-react';
import * as stylex from '@stylexjs/stylex';
import { dimensions, fonts, spacing, timings } from '@/shared/design/constants.stylex';
import { colors } from '@/shared/design/tokens.stylex';
import type { PublicationSummary } from '@/entities/publication/publication.api';
import { formatPublicationDate, localizedPublication, publicationLocale } from '@/entities/publication/publication';
import { newsPath } from '@/shared/seo/seo';
import { PublicationCover } from './PublicationCover';

const styles = stylex.create({
  list: { borderTopWidth: dimensions.borderThin, borderTopStyle: 'solid', borderTopColor: colors.foreground },
  item: { borderBottomWidth: dimensions.borderThin, borderBottomStyle: 'solid', borderBottomColor: colors.input },
  row: {
    display: 'grid', gap: { default: spacing.xs, '@media (min-width: 800px)': spacing.lg },
    gridTemplateColumns: { default: '1fr', '@media (min-width: 800px)': '11rem minmax(0, 1fr) 2rem' },
    alignItems: 'baseline', paddingBlock: spacing.lg, color: colors.foreground, textDecorationLine: 'none',
    outlineStyle: { ':focus-visible': 'solid' }, outlineColor: colors.ring, outlineWidth: '2px', outlineOffset: '-2px',
  },
  compactRow: { paddingBlock: spacing.md },
  illustratedRow: {
    gridTemplateColumns: { default: 'minmax(0, 1fr) 4.5rem', '@media (min-width: 800px)': '11rem minmax(0, 1fr) 7.5rem 2rem' },
    gridTemplateAreas: { default: '"meta thumb" "text thumb"', '@media (min-width: 800px)': '"meta text thumb arrow"' },
    columnGap: { default: spacing.md, '@media (min-width: 800px)': spacing.lg },
  },
  metaArea: { gridArea: 'meta' },
  textArea: { gridArea: 'text' },
  thumb: { gridArea: 'thumb', alignSelf: 'start' },
  arrowArea: { gridArea: 'arrow' },
  meta: {
    display: 'flex', flexWrap: 'wrap', columnGap: spacing.sm, rowGap: spacing.xxs, fontFamily: fonts.mono,
    fontSize: '0.75rem', lineHeight: 1.4, letterSpacing: '0.06em', textTransform: 'uppercase',
    fontVariantNumeric: 'tabular-nums', color: colors.mutedForeground,
  },
  metaStack: { flexDirection: { default: 'row', '@media (min-width: 800px)': 'column' } },
  title: {
    fontSize: { default: '1.25rem', '@media (min-width: 640px)': '1.375rem' }, lineHeight: 1.25, fontWeight: 600,
    letterSpacing: '-0.015em', textWrap: 'balance', overflowWrap: 'anywhere',
    textDecorationLine: { default: 'none', [stylex.when.ancestor(':hover')]: 'underline', [stylex.when.ancestor(':focus-visible')]: 'underline' }, textUnderlineOffset: '4px',
  },
  compactTitle: { fontSize: '1.0625rem' },
  summary: { marginTop: spacing.xs, maxWidth: '65ch', lineHeight: 1.55, color: colors.mutedForeground },
  arrow: {
    display: { default: 'none', '@media (min-width: 800px)': 'block' }, width: '1.25rem', height: '1.25rem', alignSelf: 'center',
    transform: { default: 'none', [stylex.when.ancestor(':hover')]: 'translateX(4px)' },
    transitionProperty: 'transform', transitionDuration: { default: timings.fast, '@media (prefers-reduced-motion: reduce)': '0s' },
  },
  role: { color: colors.foreground },
});

/**
 * Dated editorial rows: the date and category sit in the margin column like notebook annotations.
 * `roleOf` adds the credit a person holds on each item (person pages).
 */
export function PublicationList({ items, level = 'h3', compact = false, showSummary = !compact, roleOf }: {
  items: PublicationSummary[]; level?: 'h2' | 'h3' | 'h4'; compact?: boolean; showSummary?: boolean;
  roleOf?: (item: PublicationSummary) => string | null;
}) {
  const { t, i18n } = useTranslation();
  const locale = publicationLocale(i18n.language);
  const Heading = level;
  return <ul {...stylex.props(styles.list)}>
    {items.map(item => {
      const text = localizedPublication(item, { title: item.t_title, summary: item.t_summary }, locale);
      const role = roleOf?.(item);
      return <li key={item.id} {...stylex.props(styles.item)}>
        <Link to={newsPath(item.slug)} {...stylex.props(stylex.defaultMarker(), styles.row, compact ? styles.compactRow : styles.illustratedRow)}>
          <span {...stylex.props(styles.meta, !compact && styles.metaStack, !compact && styles.metaArea)}>
            <time dateTime={item.published_on}>{formatPublicationDate(item.published_on, item.date_precision, i18n.language)}</time>
            <span>{t(`news.categories.${item.category}`)}</span>
            {role && <span {...stylex.props(styles.role)}>{role}</span>}
          </span>
          <span {...stylex.props(!compact && styles.textArea)}>
            <Heading lang={text.language === locale ? undefined : text.language} {...stylex.props(styles.title, compact && styles.compactTitle)}>{text.title}</Heading>
            {showSummary && <p lang={text.language === locale ? undefined : text.language} {...stylex.props(styles.summary)}>{text.summary}</p>}
          </span>
          {!compact && <PublicationCover slug={item.slug} category={item.category} shape="square" xstyle={styles.thumb}
            image={{ url: item.cover_image_url, alt: null }} />}
          <ArrowRight aria-hidden="true" {...stylex.props(styles.arrow, !compact && styles.arrowArea)} />
        </Link>
      </li>;
    })}
  </ul>;
}
