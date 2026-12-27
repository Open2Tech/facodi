import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import * as stylex from '@stylexjs/stylex';
import { groupCultureCredits, type CultureCreditEntry, type CultureCreditRow } from '@/entities/culture/culture';
import { projectText } from '@/entities/project/project.api';
import type { Json } from '@/integrations/supabase/types';
import { personPath } from '@/shared/seo/seo';
import { safeExternalUrl } from '@/shared/lib/navigation';
import { dimensions, spacing } from '@/shared/design/constants.stylex';
import { colors } from '@/shared/design/tokens.stylex';

export type CreditProfile = {
  id: string; slug: string; entity_kind: string; display_name: string; role_label: string; headline: string; translations: Json;
};

const styles = stylex.create({
  byline: {
    display: 'flex', flexWrap: 'wrap', columnGap: spacing.lg, rowGap: spacing.xs, marginTop: spacing.md,
    fontSize: { default: '1.125rem', '@media (min-width: 640px)': '1.375rem' }, lineHeight: 1.35,
  },
  bylineRole: { display: 'block', fontSize: '0.875rem', color: colors.mutedForeground },
  bylineName: { fontWeight: 600, color: colors.foreground },
  nameLink: {
    color: 'inherit', textDecorationLine: 'underline', textDecorationThickness: { default: '1px', ':hover': '2px' },
    textUnderlineOffset: '0.2em',
  },
  section: { borderTopWidth: dimensions.borderThin, borderTopStyle: 'solid', borderTopColor: colors.foreground, paddingTop: spacing.lg },
  title: { fontSize: '1.75rem', fontWeight: 600, letterSpacing: '-0.02em', lineHeight: 1.15 },
  leads: {
    display: 'grid', marginTop: spacing.lg,
    gridTemplateColumns: { default: 'minmax(0, 1fr)', '@media (min-width: 640px)': 'repeat(auto-fit, minmax(16rem, 1fr))' },
    columnGap: spacing.xl,
  },
  lead: {
    display: 'flex', flexDirection: 'column', gap: spacing.xs, paddingBlock: spacing.lg,
    borderTopWidth: dimensions.borderThin, borderTopStyle: 'solid', borderTopColor: colors.input,
  },
  leadName: {
    fontSize: { default: '1.75rem', '@media (min-width: 640px)': '2.25rem' }, fontWeight: 600, lineHeight: 1.05,
    letterSpacing: '-0.03em', textWrap: 'balance', overflowWrap: 'anywhere',
  },
  leadRoles: { fontWeight: 600 },
  leadHeadline: { maxWidth: '52ch', color: colors.mutedForeground, lineHeight: 1.5, textWrap: 'pretty' },
  profileLink: {
    display: 'inline-flex', alignItems: 'center', gap: spacing.xs, minHeight: dimensions.touch, alignSelf: 'flex-start',
    fontWeight: 600, color: colors.foreground, textDecorationLine: { default: 'none', ':hover': 'underline' }, textUnderlineOffset: '4px',
  },
  icon: { width: '1rem', height: '1rem', flexShrink: 0 },
  subTitle: { marginTop: spacing.xl, fontSize: '1.125rem', fontWeight: 600 },
  list: { marginTop: spacing.sm, borderTopWidth: dimensions.borderThin, borderTopStyle: 'solid', borderTopColor: colors.foreground },
  row: {
    display: 'grid', gap: { default: spacing.xxs, '@media (min-width: 640px)': spacing.lg }, paddingBlock: spacing.sm,
    gridTemplateColumns: { default: 'minmax(0, 1fr)', '@media (min-width: 640px)': '14rem minmax(0, 1fr)' },
    borderBottomWidth: dimensions.borderThin, borderBottomStyle: 'solid', borderBottomColor: colors.input,
  },
  rowRole: { color: colors.mutedForeground, fontSize: '0.9375rem' },
  rowName: { fontWeight: 600, overflowWrap: 'anywhere' },
  notice: {
    paddingTop: spacing.lg, borderTopWidth: dimensions.borderThin, borderTopStyle: 'solid', borderTopColor: colors.input,
    fontSize: '0.875rem', lineHeight: 1.6, color: colors.mutedForeground,
  },
  noticeTitle: { marginBottom: spacing.xs, fontSize: '1rem', fontWeight: 600, color: colors.foreground },
  noticeBody: { display: 'flex', flexDirection: 'column', gap: spacing.xs, maxWidth: '66ch' },
  noticeLinks: { display: 'flex', flexWrap: 'wrap', columnGap: spacing.lg },
  rowDetail: { display: 'block', marginTop: spacing.xxs, fontSize: '0.9375rem', fontWeight: 400, color: colors.mutedForeground },
  sources: { marginTop: spacing.lg, fontSize: '0.875rem', color: colors.mutedForeground, lineHeight: 1.6 },
  sourceLink: {
    display: 'inline-flex', alignItems: 'center', gap: spacing.xxs, minHeight: '1.5rem', color: colors.foreground,
    textDecorationLine: 'underline', textUnderlineOffset: '3px', overflowWrap: 'anywhere',
  },
});

function useRoleText() {
  const { t } = useTranslation();
  return (roles: CultureCreditEntry<CreditProfile>['roles']) =>
    roles.map(({ role, label }) => label ?? t(`culture.roles.${role}`)).join(' · ');
}

function PersonName({ profile }: { profile: CreditProfile }) {
  return profile.entity_kind === 'person'
    ? <Link to={personPath(profile.slug)} {...stylex.props(styles.nameLink)}>{profile.display_name}</Link>
    : <>{profile.display_name}</>;
}

/** The people who made the work, right under its title; falls back to the recorded director text. */
export function CultureByline({ rows, director }: { rows: readonly CultureCreditRow<CreditProfile>[]; director: string | null }) {
  const { t } = useTranslation();
  const roleText = useRoleText();
  const { leads } = groupCultureCredits(rows);
  if (!leads.length && !director) return null;
  return <p {...stylex.props(styles.byline)}>
    {leads.length ? leads.map(entry => <span key={entry.profile.id}>
      <span {...stylex.props(styles.bylineRole)}>{roleText(entry.roles)}</span>
      <span {...stylex.props(styles.bylineName)}><PersonName profile={entry.profile} /></span>
    </span>) : <span>
      <span {...stylex.props(styles.bylineRole)}>{t('culture.roles.director')}</span>
      <span {...stylex.props(styles.bylineName)}>{director}</span>
    </span>}
  </p>;
}

/** Creators first, then crew and supervision, then the institution or programme that frames the work. */
export function CultureCredits({ rows }: { rows: readonly CultureCreditRow<CreditProfile>[] }) {
  const { t, i18n } = useTranslation();
  const roleText = useRoleText();
  const { leads, crew, context } = groupCultureCredits(rows);
  if (!leads.length && !crew.length && !context.length) return null;
  const sources = [...new Set([...leads, ...crew, ...context].flatMap(entry => entry.sources))]
    .flatMap(url => { const safe = safeExternalUrl(url); return safe ? [safe] : []; });
  // Crew labels name the specific job; context labels (a degree, a programme) describe the entity instead.
  const list = (entries: CultureCreditEntry<CreditProfile>[], contextual = false) => <dl {...stylex.props(styles.list)}>
    {entries.map(entry => {
      const details = contextual ? entry.roles.flatMap(({ label }) => label ? [label] : []) : [];
      return <div key={entry.profile.id} {...stylex.props(styles.row)}>
        <dt {...stylex.props(styles.rowRole)}>{contextual ? [...new Set(entry.roles.map(({ role }) => t(`culture.roles.${role}`)))].join(' · ') : roleText(entry.roles)}</dt>
        <dd {...stylex.props(styles.rowName)}>
          <PersonName profile={entry.profile} />
          {!!details.length && <span {...stylex.props(styles.rowDetail)}>{details.join(' · ')}</span>}
        </dd>
      </div>;
    })}
  </dl>;

  return <section aria-labelledby="culture-credits" {...stylex.props(styles.section)}>
    <h2 id="culture-credits" tabIndex={-1} {...stylex.props(styles.title)}>{t('culture.credits.title')}</h2>
    {!!leads.length && <ul {...stylex.props(styles.leads)}>
      {leads.map(entry => {
        const headline = projectText(entry.profile, i18n.language, 'headline', entry.profile.headline);
        return <li key={entry.profile.id} {...stylex.props(styles.lead)}>
          <span {...stylex.props(styles.leadRoles)}>{roleText(entry.roles)}</span>
          <span {...stylex.props(styles.leadName)}>{entry.profile.display_name}</span>
          <span {...stylex.props(styles.leadHeadline)}>{headline}</span>
          {entry.profile.entity_kind === 'person' && <Link to={personPath(entry.profile.slug)} {...stylex.props(styles.profileLink)}>
            {t('culture.credits.profile', { name: entry.profile.display_name })}<ArrowRight aria-hidden="true" {...stylex.props(styles.icon)} />
          </Link>}
        </li>;
      })}
    </ul>}
    {!!crew.length && <><h3 {...stylex.props(styles.subTitle)}>{t('culture.credits.crew')}</h3>{list(crew)}</>}
    {!!context.length && <><h3 {...stylex.props(styles.subTitle)}>{t('culture.credits.context')}</h3>{list(context, true)}</>}
    {!!sources.length && <p {...stylex.props(styles.sources)}>
      {t('culture.credits.sources')}{' '}
      {sources.map((url, index) => <span key={url}>{index > 0 && ' · '}
        <a href={url} target="_blank" rel="noopener noreferrer" {...stylex.props(styles.sourceLink)}>
          {new URL(url).hostname.replace(/^www\./, '')}<ArrowUpRight aria-hidden="true" {...stylex.props(styles.icon)} />
          <span className="sr-only">{t('common.opensInNewTab')}</span>
        </a>
      </span>)}
    </p>}
  </section>;
}

export type CultureNoticeCredit = { licence: string | null; attribution: string | null; publisher: string | null; url: string };

/** Source, rights and reuse: present and accessible, but after the work and its people. */
export function CultureSourceNotice({ credit, collection }: { credit: CultureNoticeCredit | null; collection: string | null }) {
  const { t } = useTranslation();
  const link = (href: string, label: string) => <a href={href} target="_blank" rel="noopener noreferrer" {...stylex.props(styles.sourceLink, styles.profileLink)}>
    {label}<ArrowUpRight aria-hidden="true" {...stylex.props(styles.icon)} /><span className="sr-only">{t('common.opensInNewTab')}</span>
  </a>;
  return <section aria-labelledby="culture-source" {...stylex.props(styles.notice)}>
    <h2 id="culture-source" {...stylex.props(styles.noticeTitle)}>{t('culture.credit.title')}</h2>
    <div {...stylex.props(styles.noticeBody)}>
      {credit?.publisher && <p>{t('culture.credit.publisher', { publisher: credit.publisher })}</p>}
      {credit?.attribution && <p>{t('culture.credit.attribution', { attribution: credit.attribution })}</p>}
      {credit?.licence && <p>{t('culture.credit.licence')}: {credit.licence}</p>}
      <p>{t('culture.about')}</p>
      {credit && <p>{t('culture.credit.scope')}</p>}
      <div {...stylex.props(styles.noticeLinks)}>
        {credit && link(credit.url, t('catalog.source'))}
        {collection && link(collection, t('culture.originalCollection'))}
      </div>
    </div>
  </section>;
}
