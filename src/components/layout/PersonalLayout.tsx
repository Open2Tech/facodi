import * as stylex from '@stylexjs/stylex';
import { Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink, Outlet } from 'react-router-dom';
import { PageState } from '@/components/layout/PageState';
import { dimensions, spacing } from '@/shared/design/constants.stylex';
import { colors } from '@/shared/design/tokens.stylex';
import { MY_ROUTES } from '@/shared/lib/navigation';

const styles = stylex.create({
  nav: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: spacing.xxs,
    marginBottom: spacing.lg,
    paddingBottom: spacing.xs,
    borderBottomWidth: dimensions.borderThin,
    borderBottomStyle: 'solid',
    borderBottomColor: colors.border,
  },
  link: {
    display: 'inline-flex',
    alignItems: 'center',
    minHeight: dimensions.touch,
    paddingInline: spacing.sm,
    fontSize: '0.875rem',
    lineHeight: '1.25rem',
    fontWeight: 600,
    outlineColor: { ':focus-visible': colors.ring },
    outlineWidth: { ':focus-visible': '2px' },
    outlineStyle: { ':focus-visible': 'solid' },
    outlineOffset: { ':focus-visible': '4px' },
  },
  inactive: { backgroundColor: { ':hover': colors.muted } },
  active: { backgroundColor: colors.primary, color: colors.primaryForeground },
});

const links = [
  [MY_ROUTES.overview, 'nav.personalOverview'],
  [MY_ROUTES.barbarizers, 'barbarizador.title'],
  [MY_ROUTES.notes, 'nav.notes'],
  [MY_ROUTES.profile, 'nav.profile'],
] as const;

export function PersonalLayout() {
  const { t } = useTranslation();
  return <>
    <nav aria-label={t('nav.dashboard')} {...stylex.props(styles.nav)}>
      {links.map(([to, label]) => <NavLink key={to} to={to} end className={({ isActive }) =>
        stylex.props(styles.link, isActive ? styles.active : styles.inactive).className
      }>{t(label)}</NavLink>)}
    </nav>
    <Suspense fallback={<PageState loading />}><Outlet /></Suspense>
  </>;
}
