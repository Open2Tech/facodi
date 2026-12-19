import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import * as stylex from '@stylexjs/stylex';
import { projectText, type ProjectMilestonePublic } from '@/entities/project/project.api';
import { newsPath } from '@/shared/seo/seo';
import { projectSourceUrl } from '@/shared/lib/navigation';
import { dimensions, fonts, spacing } from '@/shared/design/constants.stylex';
import { colors } from '@/shared/design/tokens.stylex';

const wide = '@media (min-width: 800px)';

const styles = stylex.create({
  list: {
    display: 'grid', position: 'relative',
    gridAutoFlow: { default: 'row', [wide]: 'column' }, gridAutoColumns: { default: 'auto', [wide]: 'minmax(0, 1fr)' },
    columnGap: spacing.xl,
    borderInlineStartWidth: { default: dimensions.borderThin, [wide]: 0 }, borderInlineStartStyle: 'solid', borderInlineStartColor: colors.foreground,
    borderTopWidth: { default: 0, [wide]: dimensions.borderThin }, borderTopStyle: 'solid', borderTopColor: colors.foreground,
  },
  item: {
    position: 'relative', display: 'grid', alignContent: 'start', gap: spacing.xs,
    paddingTop: { default: 0, [wide]: spacing.lg }, paddingBottom: { default: spacing.lg, [wide]: 0 },
    paddingInlineStart: { default: spacing.lg, [wide]: 0 },
  },
  marker: {
    position: 'absolute', width: '0.875rem', height: '0.875rem', backgroundColor: colors.background,
    borderWidth: '2px', borderStyle: 'solid', borderColor: colors.foreground,
    top: { default: '0.3rem', [wide]: '-0.4375rem' }, insetInlineStart: { default: '-0.4375rem', [wide]: 0 },
  },
  current: { backgroundColor: colors.primary, width: '1.125rem', height: '1.125rem', top: { default: '0.15rem', [wide]: '-0.5625rem' }, insetInlineStart: { default: '-0.5625rem', [wide]: 0 } },
  date: { fontFamily: fonts.mono, fontSize: '0.75rem', letterSpacing: '0.06em', textTransform: 'uppercase', fontVariantNumeric: 'tabular-nums', color: colors.mutedForeground },
  title: { fontSize: '1.1875rem', lineHeight: 1.25, fontWeight: 600, letterSpacing: '-0.015em', textWrap: 'balance', color: colors.foreground },
  link: {
    color: colors.foreground, textDecorationLine: 'underline', textUnderlineOffset: '4px',
    textDecorationColor: { default: colors.input, ':hover': colors.foreground },
  },
  here: { fontSize: '0.875rem', fontWeight: 600, color: colors.foreground },
  source: { fontSize: '0.875rem', fontWeight: 600, color: colors.foreground, textDecorationLine: 'underline', textUnderlineOffset: '4px', justifySelf: 'start' },
  summary: { maxWidth: '42ch', fontSize: '0.9375rem', lineHeight: 1.55, color: colors.mutedForeground, textWrap: 'pretty' },
});

/**
 * The project's dated milestones on one rule, each linked to the article that documents it.
 * `currentSlug` is the article being read (or the latest milestone on About) and alone gets the sun marker.
 */
export function ProjectChronology({ milestones, currentSlug, showSummary = false, labelledBy }: {
  milestones: ProjectMilestonePublic[]; currentSlug?: string | null; showSummary?: boolean; labelledBy?: string;
}) {
  const { t, i18n } = useTranslation();
  if (!milestones.length) return null;
  const ordered = [...milestones].sort((a, b) => (a.event_date ?? '').localeCompare(b.event_date ?? '') || a.sort_order - b.sort_order);
  return <ol aria-labelledby={labelledBy} {...stylex.props(styles.list)}>
    {ordered.map(milestone => {
      const slug = milestone.publication?.slug;
      const current = !!currentSlug && (slug === currentSlug || milestone.slug === currentSlug);
      const title = projectText(milestone, i18n.language, 'title', milestone.title);
      const date = projectText(milestone, i18n.language, 'date_label', milestone.date_label);
      const source = projectSourceUrl(milestone.public_source_url, i18n.language);
      return <li key={milestone.id} aria-current={current ? 'step' : undefined} {...stylex.props(styles.item)}>
        <span aria-hidden="true" {...stylex.props(styles.marker, current && styles.current)} />
        <span {...stylex.props(styles.date)}>{milestone.event_date ? <time dateTime={milestone.event_date}>{date}</time> : date}</span>
        <h3 {...stylex.props(styles.title)}>
          {slug && slug !== currentSlug ? <Link to={newsPath(slug)} {...stylex.props(styles.link)}>{title}</Link> : title}
        </h3>
        {slug && slug === currentSlug && <span {...stylex.props(styles.here)}>{t('news.youAreHere')}</span>}
        {showSummary && <p {...stylex.props(styles.summary)}>{projectText(milestone, i18n.language, 'summary', milestone.summary)}</p>}
        {showSummary && source && <a href={source} target="_blank" rel="noopener noreferrer" {...stylex.props(styles.source)}>
          {t('projectStory.source')}<span className="sr-only">{t('common.opensInNewTab')}</span>
        </a>}
      </li>;
    })}
  </ol>;
}
