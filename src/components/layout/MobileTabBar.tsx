import type { MouseEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Clapperboard, Compass, House, ListOrdered, NotebookPen, type LucideIcon } from 'lucide-react';
import * as stylex from '@stylexjs/stylex';
import { useAuth } from '@/features/auth/useAuth';
import { mobileTabs, type MobileTabKey } from '@/shared/lib/navigation';
import { dimensions, layers, spacing, timings } from '@/shared/design/constants.stylex';
import { colors } from '@/shared/design/tokens.stylex';

const tabIcons: Record<MobileTabKey, LucideIcon> = {
  home: House, explore: Compass, paths: ListOrdered, culture: Clapperboard, notes: NotebookPen,
};

const styles = stylex.create({
  bar: {
    display: { default: 'block', '@media (min-width: 800px)': 'none', '@media print': 'none' },
    position: 'fixed',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: layers.bottomNavigation,
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: colors.foregroundSubtleBorder,
    backgroundColor: colors.background,
    paddingBottom: 'env(safe-area-inset-bottom)',
    paddingLeft: 'env(safe-area-inset-left)',
    paddingRight: 'env(safe-area-inset-right)',
  },
  list: {
    marginInline: 'auto',
    display: 'grid',
    gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
    maxWidth: '32rem',
    height: { default: dimensions.phoneTabsHeight, '@media (max-height: 500px)': dimensions.compactPhoneTabsHeight },
  },
  item: { minWidth: 0 },
  link: {
    display: 'flex',
    height: '100%',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xxs,
    fontSize: '11px',
    lineHeight: 1,
    fontWeight: 600,
    color: colors.mutedForeground,
    transitionProperty: 'color',
    transitionDuration: timings.fast,
    transitionTimingFunction: 'cubic-bezier(0.4, 0, 0.2, 1)',
    outlineColor: { default: null, ':focus-visible': 'transparent' },
    boxShadow: { default: null, ':focus-visible': `inset 0 0 0 2px ${colors.ring}` },
  },
  current: { color: colors.foreground },
  chip: {
    display: 'grid',
    placeItems: 'center',
    width: spacing.xxl,
    height: { default: '1.75rem', '@media (max-height: 500px)': spacing.lg },
    transform: { default: null, [stylex.when.ancestor(':active')]: 'scale(0.9)' },
    transitionProperty: 'background-color, transform',
    transitionDuration: timings.fast,
    transitionTimingFunction: 'ease-out',
  },
  idleChip: {
    backgroundColor: { default: null, [stylex.when.ancestor(':hover')]: colors.muted },
  },
  currentChip: { color: colors.ink },
  home: { backgroundColor: colors.brandCyan },
  explore: { backgroundColor: colors.primary },
  paths: { backgroundColor: colors.brandPink },
  culture: { backgroundColor: colors.brandCoral },
  notes: { backgroundColor: colors.brandMint },
  label: {
    maxWidth: '100%',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    paddingInline: { default: spacing.xxs, '@media (max-height: 500px)': 0 },
    position: { default: null, '@media (max-height: 500px)': 'absolute' },
    width: { default: null, '@media (max-height: 500px)': 1 },
    height: { default: null, '@media (max-height: 500px)': 1 },
    clipPath: { default: null, '@media (max-height: 500px)': 'inset(50%)' },
  },
});

/** Primary areas for phones; the header menu keeps only what these tabs do not reach. */
export function MobileTabBar() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { pathname } = useLocation();
  const tabs = mobileTabs(!!user && !user.is_anonymous);
  const labels: Record<MobileTabKey, string> = { home: t('nav.home'), explore: t('nav.explore'), paths: t('nav.paths'), culture: t('culture.nav'), notes: t('nav.notes') };

  // Re-selecting the current area returns to its top, as in native tab bars.
  function reselect(event: MouseEvent, to: string) {
    if (pathname !== to) return;
    event.preventDefault();
    window.scrollTo({ top: 0, behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }

  return <nav data-tab-bar aria-label={t('nav.tabs')} {...stylex.props(styles.bar)}>
    <ul {...stylex.props(styles.list)}>
      {tabs.map(({ key, to, active }) => {
        const Icon = tabIcons[key];
        const current = active(pathname);
        return <li key={key} {...stylex.props(styles.item)}>
          <Link to={to} aria-current={current ? 'page' : undefined} onClick={event => reselect(event, to)}
            {...stylex.props(stylex.defaultMarker(), styles.link, current && styles.current)}>
            <span aria-hidden="true" {...stylex.props(styles.chip, current ? [styles.currentChip, styles[key]] : styles.idleChip)}>
              <Icon size={20} strokeWidth={current ? 2.25 : 1.75} />
            </span>
            <span {...stylex.props(styles.label)}>{labels[key]}</span>
          </Link>
        </li>;
      })}
    </ul>
  </nav>;
}
