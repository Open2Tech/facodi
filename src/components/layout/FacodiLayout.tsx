import { lazy, Suspense, useEffect } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight, CloudOff } from 'lucide-react';
import { Helmet } from 'react-helmet-async';
import { useSeoClaims } from '@/components/layout/seoClaims';
import { LEGAL_DOCUMENTS, legalPath } from '@/components/legal/legalDocuments';
import { useAuth } from '@/features/auth/useAuth';
import { MY_ROUTES } from '@/shared/lib/navigation';
import { SOCIAL_PROFILES } from '@/shared/seo/seo';
import { isPrivateRoute, isPreviewHost, NOINDEX } from '@/shared/seo/indexingPolicy';
import { SectionLink } from '@/components/layout/SectionLink';
import { LEARNER_PROFILE_COLLECTION_ENABLED } from '@/entities/learner/learnerProfileRelease';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { MobileTabBar } from '@/components/layout/MobileTabBar';
import { hasPendingUpdate, useOnline } from '@/shared/lib/pwa';

// Do not pull profile collection code into the public shell while the release gate is closed.
const LearnerProfileInvitation = lazy(() => import('@/components/profile/LearnerProfileInvitation').then(module => ({ default: module.LearnerProfileInvitation })));

const footerLink = 'inline-flex min-h-11 max-w-full items-center [overflow-wrap:anywhere] font-medium underline-offset-4 transition-colors motion-reduce:transition-none hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary';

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
  const footer = [
    { title: t('footer.learn'), swatch: 'bg-primary', textTone: 'text-primary', links: [{ to: '/courses', title: t('content.courses') }, { to: '/units', title: t('content.curricular_units') }, { to: '/resources', title: t('nav.resources') }, { to: '/cultura', title: t('culture.nav') }, { to: '/sequences', title: t('nav.sequences') }] },
    { title: t('footer.project'), swatch: 'bg-brand-cyan', textTone: 'text-brand-cyan', links: [{ to: '/about', title: t('nav.about') }, { to: '/how-it-works', title: t('learningGuide.nav') }, { to: '/community', title: t('projectCommunity.nav') }, { to: '/about#contribute', title: t('footer.contribute') }] },
    { title: t('footer.account'), swatch: 'bg-brand-mint', textTone: 'text-brand-mint', links: user && !user.is_anonymous
      ? [{ to: MY_ROUTES.overview, title: t('nav.dashboard') }]
      : [{ to: '/login', title: t('nav.login') }, { to: '/notes', title: t('nav.notes') }] },
  ];
  const legalLinks = LEGAL_DOCUMENTS.map(document => ({ to: legalPath(document), title: t(`legal.nav.${document}`) }));
  return <div className="flex min-h-screen flex-col pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] max-[799px]:pb-[calc(4rem+env(safe-area-inset-bottom))] max-[799px]:[@media(max-height:500px)]:pb-[calc(3rem+env(safe-area-inset-bottom))]">
    <Helmet>
      {!seoClaims.page && <title>{`FACODI — ${t('brand.tagline')}`}</title>}
      {!seoClaims.page && <meta name="description" content={t('brand.description')} />}
      {(privateRoute || isWorkersPreview) && !seoClaims.robots && <meta name="robots" content={NOINDEX} />}
    </Helmet>
    <SectionLink hash="#main" className="sr-only z-50 bg-primary p-4 text-primary-foreground focus:not-sr-only focus:absolute">{t('nav.skip')}</SectionLink>
    <SiteHeader />
    <div role="status" className="pointer-events-none fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 max-[799px]:[@media(max-height:500px)]:bottom-[calc(3rem+env(safe-area-inset-bottom))] min-[800px]:bottom-0 print:hidden">
      {!online && <p className="flex items-center justify-center gap-2 bg-ink px-5 py-2 text-center text-xs text-ink-foreground"><CloudOff className="size-4 shrink-0" aria-hidden="true" />{t('connectivity.offline')}</p>}
    </div>
    {/* At least one screen tall (minus the 5rem header), so the footer starts below the fold while a page loads
        its data and never jumps into view (cumulative layout shift). */}
    <main id="main" tabIndex={-1} className="mx-auto min-h-[calc(100svh-5rem)] w-full max-w-7xl flex-1 px-5 py-8 outline-none sm:py-12 lg:px-8">
      {LEARNER_PROFILE_COLLECTION_ENABLED && user && !user.is_anonymous && role === 'user' && <Suspense fallback={null}><LearnerProfileInvitation key={user.id} userId={user.id} /></Suspense>}
      <Outlet />
    </main>
    <footer className="mt-12 bg-ink text-ink-foreground">
      <div aria-hidden="true" className="grid h-1.5 grid-cols-6">
        <span className="bg-primary" />
        <span className="bg-brand-orange" />
        <span className="bg-brand-pink" />
        <span className="bg-brand-cyan" />
        <span className="bg-brand-mint" />
        <span className="bg-brand-coral" />
      </div>
      <div className="mx-auto grid max-w-7xl gap-8 px-5 py-10 sm:py-14 text-sm sm:grid-cols-2 lg:grid-cols-[minmax(0,1.6fr)_repeat(3,minmax(0,1fr))] lg:px-8">
        <div>
          <Link to="/" className="inline-flex min-h-11 items-center gap-2 text-2xl font-bold tracking-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"><img src="/favicon.svg" alt="" width="28" height="28" /><span>FACODI<span className="text-primary" aria-hidden="true">.</span></span></Link>
          <p className="mt-4 max-w-xs leading-relaxed text-ink-foreground/80">{t('brand.footer')}</p>
          <p className="mt-3 max-w-xs border-l-2 border-brand-cyan pl-3 text-xs leading-relaxed text-ink-foreground/85">{t('brand.betaNotice')}</p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Link to="/suggest" className="inline-flex min-h-11 max-w-full items-center gap-1.5 border border-ink-foreground/25 bg-brand-cyan px-3 py-1.5 text-xs font-semibold text-ink transition-[filter] motion-reduce:transition-none hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
              {t('suggest.nav')}<ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <a href={SOCIAL_PROFILES[0]} target="_blank" rel="me noopener noreferrer" className={`${footerLink} gap-1 text-ink-foreground/85`}>
              {t('footer.instagram')}<ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
        </div>
        {footer.map(column => <nav key={column.title} aria-label={column.title} className="min-w-0">
          <h2 className={`mb-4 flex items-center gap-2 font-mono text-xs font-medium uppercase tracking-[0.12em] ${column.textTone}`}>
            <span className={`h-2.5 w-2.5 shrink-0 ${column.swatch}`} aria-hidden="true" />
            {column.title}
          </h2>
          <ul className="space-y-0.5">{column.links.map(link => <li key={link.to}><Link to={link.to} className={`${footerLink} text-ink-foreground/85`}>{link.title}</Link></li>)}</ul>
        </nav>)}
      </div>
      <div className="border-t border-ink-foreground/15">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-5 py-5 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <p className="font-mono text-xs text-ink-foreground/70">{t('footer.note')}</p>
          <nav aria-label={t('footer.legal')}>
            <ul className="flex flex-wrap gap-x-5 gap-y-2 text-xs">{legalLinks.map(link => <li key={link.to}><Link to={link.to} className={`${footerLink} text-ink-foreground/80`}>{link.title}</Link></li>)}</ul>
          </nav>
        </div>
      </div>
    </footer>
    <MobileTabBar />
  </div>;
}
