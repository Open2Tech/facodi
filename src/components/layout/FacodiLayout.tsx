import { lazy, Suspense, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CloudOff } from 'lucide-react';
import { Helmet } from 'react-helmet-async';
import * as stylex from '@stylexjs/stylex';
import { useSeoClaims } from '@/components/layout/seoClaims';
import { useAuth } from '@/features/auth/useAuth';
import { isPrivateRoute, isPreviewHost, NOINDEX } from '@/shared/seo/indexingPolicy';
import { SectionLink } from '@/components/layout/SectionLink';
import { LEARNER_PROFILE_COLLECTION_ENABLED } from '@/entities/learner/learnerProfileRelease';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { MobileTabBar } from '@/components/layout/MobileTabBar';
import { hasPendingUpdate, useOnline } from '@/shared/lib/pwa';
import { dimensions, layers, spacing } from '@/shared/design/constants.stylex';
import { colors } from '@/shared/design/tokens.stylex';

// Do not pull profile collection code into the public shell while the release gate is closed.
const LearnerProfileInvitation = lazy(() => import('@/components/profile/LearnerProfileInvitation').then(module => ({ default: module.LearnerProfileInvitation })));

const styles = stylex.create({
  frame: {
    display: 'flex',
    flexDirection: 'column',
    minHeight: '100vh',
    paddingLeft: 'env(safe-area-inset-left)',
    paddingRight: 'env(safe-area-inset-right)',
    paddingBottom: {
      default: `calc(${dimensions.phoneTabsHeight} + env(safe-area-inset-bottom))`,
      '@media (max-width: 799px) and (max-height: 500px)': `calc(${dimensions.compactPhoneTabsHeight} + env(safe-area-inset-bottom))`,
      '@media (min-width: 800px)': 0,
    },
  },
  main: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: '0%',
    marginInline: 'auto',
    width: '100%',
    maxWidth: dimensions.pageMaxWidth,
    minHeight: `calc(100svh - ${dimensions.desktopHeaderHeight})`,
    paddingBlock: { default: spacing.xl, '@media (min-width: 640px)': spacing.xxl },
    paddingInline: { default: spacing.pageGutter, '@media (min-width: 1024px)': spacing.xl },
    outlineStyle: 'none',
  },
  connectivity: {
    display: { default: 'block', '@media print': 'none' },
    pointerEvents: 'none',
    position: 'fixed',
    left: 0,
    right: 0,
    bottom: {
      default: `calc(${dimensions.phoneTabsHeight} + env(safe-area-inset-bottom))`,
      '@media (max-width: 799px) and (max-height: 500px)': `calc(${dimensions.compactPhoneTabsHeight} + env(safe-area-inset-bottom))`,
      '@media (min-width: 800px)': 0,
    },
    zIndex: layers.bottomNavigation,
  },
  offlineNotice: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingInline: spacing.pageGutter,
    paddingBlock: spacing.xs,
    backgroundColor: colors.ink,
    color: colors.inkForeground,
    textAlign: 'center',
    fontSize: '0.75rem',
    lineHeight: '1rem',
  },
  offlineIcon: { flexShrink: 0 },
});

export default function FacodiLayout() {
  const { t, i18n } = useTranslation();
  const { user, role } = useAuth();
  const location = useLocation();
  const seoClaims = useSeoClaims();
  const online = useOnline();
  const isWorkersPreview = isPreviewHost(window.location.hostname);
  const privateRoute = isPrivateRoute(location.pathname);
  useEffect(() => {
    // A deployment activated while this tab was open: load it at a page boundary, never mid-task.
    if (hasPendingUpdate()) window.location.reload();
    else window.scrollTo(0, 0);
  }, [location.pathname]);
  useEffect(() => { document.documentElement.lang = i18n.language; }, [i18n.language]);
  return <div {...stylex.props(styles.frame)}>
    <Helmet>
      {!seoClaims.page && <title>{`FACODI — ${t('brand.tagline')}`}</title>}
      {!seoClaims.page && <meta name="description" content={t('brand.description')} />}
      {(privateRoute || isWorkersPreview) && !seoClaims.robots && <meta name="robots" content={NOINDEX} />}
    </Helmet>
    <SectionLink hash="#main" className="sr-only z-50 bg-primary p-4 text-primary-foreground focus:not-sr-only focus:absolute">{t('nav.skip')}</SectionLink>
    <SiteHeader />
    <div role="status" {...stylex.props(styles.connectivity)}>
      {!online && <p {...stylex.props(styles.offlineNotice)}><CloudOff size={16} {...stylex.props(styles.offlineIcon)} aria-hidden="true" />{t('connectivity.offline')}</p>}
    </div>
    {/* At least one screen tall (minus the 5rem header), so the footer starts below the fold while a page loads
        its data and never jumps into view (cumulative layout shift). */}
    <main id="main" tabIndex={-1} {...stylex.props(styles.main)}>
      {LEARNER_PROFILE_COLLECTION_ENABLED && user && !user.is_anonymous && role === 'user' && <Suspense fallback={null}><LearnerProfileInvitation key={user.id} userId={user.id} /></Suspense>}
      <Outlet />
    </main>
    <SiteFooter hasAccount={!!user && !user.is_anonymous} />
    <MobileTabBar />
  </div>;
}
