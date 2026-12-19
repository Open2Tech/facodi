import * as stylex from '@stylexjs/stylex';
import { ArrowUpRight } from 'lucide-react';
import { Trans, useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { BrandRule } from '@/components/layout/BrandRule';
import { LEGAL_DOCUMENTS, legalPath } from '@/components/legal/legalDocuments';
import { dimensions, fonts, spacing, timings } from '@/shared/design/constants.stylex';
import { colors } from '@/shared/design/tokens.stylex';
import { MY_ROUTES } from '@/shared/lib/navigation';
import { personPath, SOCIAL_PROFILES } from '@/shared/seo/seo';

const styles = stylex.create({
  footer: { marginTop: spacing.xxl, backgroundColor: colors.ink, color: colors.inkForeground },
  container: {
    marginInline: 'auto',
    maxWidth: dimensions.pageMaxWidth,
    paddingInline: { default: spacing.pageGutter, '@media (min-width: 1024px)': spacing.xl },
  },
  upper: {
    display: 'grid',
    gridTemplateColumns: {
      default: null,
      '@media (min-width: 640px)': 'repeat(2, minmax(0, 1fr))',
      '@media (min-width: 1024px)': 'minmax(0, 1.6fr) repeat(3, minmax(0, 1fr))',
    },
    gap: spacing.xl,
    paddingBlock: { default: '40px', '@media (min-width: 640px)': '56px' },
    fontSize: '0.875rem',
    lineHeight: '1.25rem',
  },
  brand: {
    display: 'inline-flex',
    alignItems: 'center',
    minHeight: dimensions.touch,
    gap: spacing.xs,
    fontSize: '1.5rem',
    lineHeight: '2rem',
    fontWeight: 700,
    letterSpacing: '-0.025em',
  },
  focus: {
    outlineColor: { default: null, ':focus-visible': colors.primary },
    outlineWidth: { default: null, ':focus-visible': '2px' },
    outlineStyle: { default: null, ':focus-visible': 'solid' },
    outlineOffset: { default: null, ':focus-visible': 0 },
  },
  wordmarkDot: { color: colors.primary },
  description: {
    marginTop: spacing.md,
    maxWidth: '20rem',
    lineHeight: 1.625,
    color: `color-mix(in srgb, ${colors.inkForeground} 80%, transparent)`,
  },
  betaNotice: {
    marginTop: spacing.sm,
    maxWidth: '20rem',
    paddingInlineStart: spacing.sm,
    borderInlineStartStyle: 'solid',
    borderInlineStartWidth: '2px',
    borderInlineStartColor: colors.brandCyan,
    color: `color-mix(in srgb, ${colors.inkForeground} 85%, transparent)`,
    fontSize: '0.75rem',
    lineHeight: 1.625,
  },
  actions: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm, marginTop: spacing.pageGutter },
  suggest: {
    display: 'inline-flex',
    alignItems: 'center',
    minHeight: dimensions.touch,
    maxWidth: '100%',
    columnGap: '6px',
    borderWidth: dimensions.borderThin,
    borderStyle: 'solid',
    borderColor: `color-mix(in srgb, ${colors.inkForeground} 25%, transparent)`,
    backgroundColor: colors.brandCyan,
    color: colors.ink,
    paddingInline: spacing.sm,
    paddingBlock: '6px',
    fontSize: '0.75rem',
    lineHeight: '1rem',
    fontWeight: 600,
    transitionProperty: 'filter',
    transitionDuration: { default: timings.fast, '@media (prefers-reduced-motion: reduce)': '0s' },
    filter: { default: 'none', ':hover': 'brightness(0.95)' },
  },
  link: {
    display: 'inline-flex',
    alignItems: 'center',
    minHeight: dimensions.touch,
    maxWidth: '100%',
    overflowWrap: 'anywhere',
    fontWeight: 500,
    textUnderlineOffset: '4px',
    textDecorationLine: { default: 'none', ':hover': 'underline' },
    color: { default: `color-mix(in srgb, ${colors.inkForeground} 85%, transparent)`, ':hover': colors.primary },
    transitionProperty: 'color, text-decoration-color',
    transitionDuration: { default: timings.fast, '@media (prefers-reduced-motion: reduce)': '0s' },
  },
  social: { gap: spacing.xxs },
  column: { minWidth: 0 },
  columnTitle: {
    display: 'flex',
    alignItems: 'center',
    gap: spacing.xs,
    marginBottom: spacing.md,
    fontWeight: 500,
    textTransform: 'uppercase',
    letterSpacing: '0.12em',
  },
  metadata: {
    fontFamily: fonts.mono,
    fontSize: '0.8125rem',
    lineHeight: '1.125rem',
  },
  learn: { color: colors.primary },
  project: { color: colors.brandCyan },
  account: { color: colors.brandMint },
  swatch: { width: '10px', height: '10px', flexShrink: 0, backgroundColor: 'currentColor' },
  links: { display: 'flex', flexDirection: 'column', rowGap: '2px' },
  lower: {
    borderTopStyle: 'solid',
    borderTopWidth: dimensions.borderThin,
    borderTopColor: `color-mix(in srgb, ${colors.inkForeground} 15%, transparent)`,
  },
  lowerContent: {
    display: 'flex',
    flexDirection: { default: 'column', '@media (min-width: 1024px)': 'row' },
    alignItems: { default: null, '@media (min-width: 1024px)': 'center' },
    justifyContent: { default: null, '@media (min-width: 1024px)': 'space-between' },
    gap: spacing.md,
    paddingBlock: spacing.pageGutter,
    fontSize: '0.75rem',
    lineHeight: '1rem',
  },
  note: { color: `color-mix(in srgb, ${colors.inkForeground} 70%, transparent)` },
  creditLink: {
    color: colors.inkForeground,
    textDecorationLine: 'underline',
    textUnderlineOffset: '3px',
  },
  legalLinks: { display: 'flex', flexWrap: 'wrap', columnGap: spacing.pageGutter, rowGap: spacing.xs },
  legalLink: {
    color: { default: `color-mix(in srgb, ${colors.inkForeground} 80%, transparent)`, ':hover': colors.primary },
  },
});

export function SiteFooter({ hasAccount }: { hasAccount: boolean }) {
  const { t } = useTranslation();
  const columns = {
    learn: [{ to: '/courses', title: t('content.courses') }, { to: '/units', title: t('content.curricular_units') }, { to: '/resources', title: t('nav.resources') }, { to: '/cultura', title: t('culture.nav') }, { to: '/sequences', title: t('nav.sequences') }, { to: '/labs', title: t('labs.open') }],
    project: [{ to: '/about', title: t('nav.about') }, { to: '/news', title: t('nav.news') }, { to: '/how-it-works', title: t('learningGuide.nav') }, { to: '/community', title: t('projectCommunity.nav') }, { to: '/about#contribute', title: t('footer.contribute') }, { to: '/community/join', title: t('communityJoin.cta') }, { to: '/playlists/submit', title: t('playlistSubmit.send') }],
    account: hasAccount ? [{ to: MY_ROUTES.overview, title: t('nav.dashboard') }, { to: MY_ROUTES.notes, title: t('nav.notes') }] : [{ to: '/login', title: t('nav.login') }, { to: '/notes', title: t('nav.notes') }],
  };

  return <footer {...stylex.props(styles.footer)}>
    <BrandRule variant="footer" />
    <div {...stylex.props(styles.container, styles.upper)}>
      <div>
        <Link to="/" {...stylex.props(styles.brand, styles.focus)}><img src="/favicon.svg" alt="" width="28" height="28" /><span>FACODI<span aria-hidden="true" {...stylex.props(styles.wordmarkDot)}>.</span></span></Link>
        <p {...stylex.props(styles.description)}>{t('brand.footer')}</p>
        <p {...stylex.props(styles.betaNotice)}>{t('brand.betaNotice')}</p>
        <div {...stylex.props(styles.actions)}>
          <Link to="/suggest" {...stylex.props(styles.suggest, styles.focus)}>
            {t('suggest.nav')}<ArrowUpRight size={14} aria-hidden="true" />
          </Link>
          <a href={SOCIAL_PROFILES[0]} target="_blank" rel="me noopener noreferrer" {...stylex.props(styles.link, styles.social, styles.focus)}>
            {t('footer.instagram')}<ArrowUpRight size={16} aria-hidden="true" />
          </a>
        </div>
      </div>
      {(['learn', 'project', 'account'] as const).map(column => <nav key={column} aria-label={t(`footer.${column}`)} {...stylex.props(styles.column)}>
        <h2 {...stylex.props(styles.columnTitle, styles.metadata, styles[column])}>
          <span aria-hidden="true" {...stylex.props(styles.swatch)} />
          {t(`footer.${column}`)}
        </h2>
        <ul {...stylex.props(styles.links)}>{columns[column].map(link => <li key={link.to}><Link to={link.to} {...stylex.props(styles.link, styles.focus)}>{link.title}</Link></li>)}</ul>
      </nav>)}
    </div>
    <div {...stylex.props(styles.lower)}>
      <div {...stylex.props(styles.container, styles.lowerContent)}>
        <p {...stylex.props(styles.metadata, styles.note)}>
          <Trans i18nKey="footer.note" components={{ founder: <Link to={personPath('marcelo-santos')} {...stylex.props(styles.creditLink, styles.focus)} /> }} />
        </p>
        <nav aria-label={t('footer.legal')}>
          <ul {...stylex.props(styles.legalLinks)}>{LEGAL_DOCUMENTS.map(document => <li key={document}>
            <Link to={legalPath(document)} {...stylex.props(styles.link, styles.legalLink, styles.focus)}>{t(`legal.nav.${document}`)}</Link>
          </li>)}</ul>
        </nav>
      </div>
    </div>
  </footer>;
}
