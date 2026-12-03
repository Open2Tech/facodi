import { StudySectionIndex } from '@/components/layout/StudySectionIndex';
import { LabProgressOverview } from '@/components/dashboard/LabProgressOverview';
import { CommunityReviewOverview } from '@/components/dashboard/CommunityReviewOverview';
import { CommunityProgressOverview } from '@/components/dashboard/CommunityProgressOverview';
import { DiscoveryAlbum } from '@/components/discoveries/DiscoveryAlbum';
import { Link, useSearchParams } from 'react-router-dom';
import { lazy, Suspense } from 'react';
import { PageState } from '@/components/layout/PageState';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight, BookOpen, Flag, FlaskConical, Lightbulb, ListVideo, NotebookPen, PenSquare, ShieldCheck, UserRound, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/features/auth/useAuth';
import { canAccessFacodiRoute } from '@/entities/facodi/access';
import { NotebookOverview } from '@/components/notes/NotebookOverview';
import { SequenceOverview } from '@/components/sequence/SequenceOverview';
import { StudyMilestones } from '@/components/sequence/StudyMilestones';
import { ContinueLearning } from '@/components/sequence/ContinueLearning';
import { MonthlyChallenge } from '@/components/sequence/MonthlyChallenge';
import { LearnerDiscoveryOverview } from '@/components/dashboard/LearnerDiscoveryOverview';
import { MyCourse } from '@/components/dashboard/MyCourse';
import { IfesProgressOverview } from '@/components/course/IfesProgressOverview';

const EducationalCoverageDashboard = lazy(() => import('@/components/dashboard/EducationalCoverageDashboard'));
const KnowledgeFactoryDashboard = lazy(() => import('@/components/dashboard/KnowledgeFactoryDashboard'));

export default function Dashboard() {
  const { t } = useTranslation();
  const { user, role } = useAuth();
  const [params] = useSearchParams();
  const canMonitor = canAccessFacodiRoute(role, 'editor');
  if (canMonitor && params.get('view') === 'coverage') return <Suspense fallback={<PageState loading />}><EducationalCoverageDashboard /></Suspense>;
  if (canMonitor && params.get('view') === 'knowledge-factory') return <Suspense fallback={<PageState loading />}><KnowledgeFactoryDashboard /></Suspense>;
  const name = typeof user?.user_metadata.full_name === 'string' ? user.user_metadata.full_name.trim() : '';
  const links: { to: string; title: string; description: string; icon: LucideIcon; fill: string; hoverTint: string }[] = [
    { to: '/courses', title: t('nav.courses'), description: t('dashboard.catalog'), icon: BookOpen, fill: 'bg-primary', hoverTint: 'hover:bg-primary/15' },
    { to: '/profile', title: t('nav.profile'), description: t('dashboard.account'), icon: UserRound, fill: 'bg-brand-cyan', hoverTint: 'hover:bg-brand-cyan/15' },
    { to: '/suggest#suggest-history', title: t('suggest.history'), description: t('dashboard.suggestions'), icon: Lightbulb, fill: 'bg-brand-orange', hoverTint: 'hover:bg-brand-orange/15' },
    ...(canAccessFacodiRoute(role, 'editor') ? [{ to: '/editor', title: t('nav.editor'), description: t('dashboard.editor'), icon: PenSquare, fill: 'bg-brand-mint', hoverTint: 'hover:bg-brand-mint/15' }] : []),
    ...(role === 'admin' ? [{ to: '/admin', title: t('nav.admin'), description: t('dashboard.admin'), icon: ShieldCheck, fill: 'bg-brand-coral', hoverTint: 'hover:bg-brand-coral/15' }] : []),
  ];
  return <>
    <header className="border border-foreground border-t-4 border-t-primary bg-card p-6 sm:p-8">
      <h1 className="break-words text-4xl font-semibold leading-[1.05] tracking-[-0.03em] [text-wrap:balance] sm:text-5xl">{name ? t('dashboard.welcome', { name }) : t('dashboard.welcomeAnonymous')}</h1>
      <p className="mt-3 max-w-prose text-muted-foreground">{t('dashboard.description')}</p>
      {!name && <p className="mt-3 text-sm"><Link to="/profile" className="font-semibold underline underline-offset-4">{t('dashboard.addName')}</Link></p>}
      <dl className="mt-6 flex flex-wrap gap-x-10 gap-y-4 border-t border-input pt-5 text-sm">
        <div><dt className="text-muted-foreground">{t('auth.email')}</dt><dd className="mt-1 break-all font-medium">{user?.email}</dd></div>
        <div><dt className="text-muted-foreground">{t('dashboard.role')}</dt><dd className="mt-1"><span className="inline-flex border border-foreground/40 bg-primary px-2.5 py-0.5 font-mono text-xs font-semibold text-brand-ink">{t(`roles.${role}`)}</span></dd></div>
      </dl>
    </header>
    {canMonitor && <Link to="/dashboard?view=knowledge-factory" className="group mt-6 flex items-center gap-4 border border-foreground bg-card p-5 transition-colors motion-reduce:transition-none hover:border-primary focus-visible:ring-2 focus-visible:ring-ring">
      <span className="grid h-12 w-12 shrink-0 place-items-center border border-foreground bg-brand-cyan text-brand-ink"><ShieldCheck className="h-6 w-6" aria-hidden="true"/></span>
      <span className="min-w-0 flex-1"><span className="block font-semibold">Knowledge Factory · Control Tower</span><span className="mt-1 block text-sm text-muted-foreground">Indicadores, produção, curadoria e evolução operacional.</span></span>
      <ArrowUpRight className="shrink-0 motion-safe:transition-transform motion-safe:group-hover:-translate-y-0.5 motion-safe:group-hover:translate-x-0.5" aria-hidden="true"/>
    </Link>}
    {canMonitor && <Link to="/dashboard?view=coverage" className="group mt-3 flex items-center gap-4 border border-foreground bg-card p-5 transition-colors motion-reduce:transition-none hover:border-primary focus-visible:ring-2 focus-visible:ring-ring">
      <span className="grid h-12 w-12 shrink-0 place-items-center border border-foreground bg-brand-mint text-brand-ink"><BookOpen className="h-6 w-6" aria-hidden="true"/></span>
      <span className="min-w-0 flex-1"><span className="block font-semibold">{t('coverage.title')}</span><span className="mt-1 block text-sm text-muted-foreground">{t('coverage.description')}</span></span>
      <ArrowUpRight className="shrink-0 motion-safe:transition-transform motion-safe:group-hover:-translate-y-0.5 motion-safe:group-hover:translate-x-0.5" aria-hidden="true"/>
    </Link>}
    <StudySectionIndex label={t('nav.dashboard')} sections={[
      { hash: '#my-course', label: t('myCourse.eyebrow'), icon: BookOpen, visible: Boolean(user) },
      { hash: '#dashboard-sequences', label: t('sequences.overviewTitle'), icon: ListVideo },
      { hash: '#dashboard-lab-progress', label: t('labChallenges.overviewTitle'), icon: FlaskConical, visible: Boolean(user && !user.is_anonymous) },
      { hash: '#dashboard-notebook', label: t('notes.overviewTitle'), icon: NotebookPen },
      { hash: '#dashboard-milestones', label: t('milestones.title'), icon: Flag },
    ]} />
    <ContinueLearning className="mt-8" />
    <MyCourse className="mt-8" />
    <LearnerDiscoveryOverview />
    <SequenceOverview />
    <CommunityProgressOverview />
    <LabProgressOverview />
    <IfesProgressOverview />
    <NotebookOverview />
    <CommunityReviewOverview />
    <StudyMilestones />
    <MonthlyChallenge className="mt-8" />
    <DiscoveryAlbum className="mt-8" />
    <h2 className="sr-only">{t('dashboard.shortcuts')}</h2>
    <ul className="mt-8 grid gap-px border border-foreground bg-foreground sm:grid-cols-2">
      {links.map(({ to, title, description, icon: Icon, fill, hoverTint }) => <li key={to} className="bg-background sm:last:odd:col-span-2">
        <Link to={to} className={cn('group flex h-full items-start gap-5 p-6 transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring', hoverTint)}>
          <span className={cn('grid h-12 w-12 shrink-0 place-items-center border border-foreground text-brand-ink', fill)} aria-hidden="true"><Icon className="h-6 w-6" strokeWidth={1.75} /></span>
          <span className="min-w-0 flex-1"><span className="block text-xl font-semibold decoration-2 underline-offset-4 group-hover:underline">{title}</span><span className="mt-2 block text-muted-foreground">{description}</span></span>
          <ArrowUpRight className="mt-1 shrink-0 motion-safe:transition-transform motion-safe:group-hover:-translate-y-0.5 motion-safe:group-hover:translate-x-0.5" aria-hidden="true" />
        </Link>
      </li>)}
    </ul>
  </>;
}
