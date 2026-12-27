import { StudySectionIndex } from '@/components/layout/StudySectionIndex';
import { LabProgressOverview } from '@/components/dashboard/LabProgressOverview';
import { CommunityReviewOverview } from '@/components/dashboard/CommunityReviewOverview';
import { CommunityProgressOverview } from '@/components/dashboard/CommunityProgressOverview';
import { DiscoveryAlbum } from '@/components/discoveries/DiscoveryAlbum';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { lazy, Suspense, useEffect, useState } from 'react';
import { PageState } from '@/components/layout/PageState';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight, BookOpen, Flag, FlaskConical, Lightbulb, ListVideo, NotebookPen, PenSquare, ShieldCheck, Target, UserRound, type LucideIcon } from 'lucide-react';
import * as stylex from '@stylexjs/stylex';
import { useAuth } from '@/features/auth/useAuth';
import { canAccessFacodiRoute } from '@/entities/facodi/access';
import { NotebookOverview } from '@/components/notes/NotebookOverview';
import { SequenceOverview } from '@/components/sequence/SequenceOverview';
import { StudyMilestones } from '@/components/sequence/StudyMilestones';
import { ContinueLearning } from '@/components/sequence/ContinueLearning';
import { PreparationGoalOverview } from '@/components/preparation/PreparationGoalOverview';
import { MonthlyChallenge } from '@/components/sequence/MonthlyChallenge';
import { LearnerDiscoveryOverview } from '@/components/dashboard/LearnerDiscoveryOverview';
import { MyCourse } from '@/components/dashboard/MyCourse';
import { IfesProgressOverview } from '@/components/course/IfesProgressOverview';
import { useMySequences } from '@/features/sequences/useSequences';
import { InstallAppPrompt } from '@/components/layout/InstallAppPrompt';
import { breakpoints, dimensions, fonts, motion, spacing, timings } from '@/shared/design/constants.stylex';
import { colors } from '@/shared/design/tokens.stylex';

const EducationalCoverageDashboard = lazy(() => import('@/components/dashboard/EducationalCoverageDashboard'));

const styles = stylex.create({
  section: { marginTop: spacing.xl },
  installPrompt: { marginTop: spacing.lg },
  hero: {
    borderWidth: dimensions.borderThin,
    borderStyle: 'solid',
    borderColor: colors.foreground,
    borderTopWidth: '4px',
    borderTopColor: colors.primary,
    backgroundColor: colors.card,
    padding: { default: spacing.lg, [breakpoints.small]: spacing.xl },
  },
  heroHeading: {
    overflowWrap: 'break-word',
    fontSize: { default: '2.25rem', [breakpoints.small]: '3rem' },
    fontWeight: 600,
    lineHeight: 1.05,
    letterSpacing: '-0.03em',
    textWrap: 'balance',
  },
  description: { marginTop: spacing.sm, maxWidth: '65ch', color: colors.mutedForeground },
  addName: {
    display: 'inline-block',
    marginTop: spacing.sm,
    fontSize: '0.875rem',
    fontWeight: 600,
    textDecorationLine: 'underline',
    textUnderlineOffset: '4px',
  },
  metadata: {
    display: { default: 'none', [breakpoints.small]: 'flex' },
    flexWrap: 'wrap',
    columnGap: '2.5rem',
    rowGap: spacing.md,
    marginTop: spacing.lg,
    borderTopWidth: dimensions.borderThin,
    borderTopStyle: 'solid',
    borderTopColor: colors.input,
    paddingTop: spacing.pageGutter,
    fontSize: '0.875rem',
  },
  metadataLabel: { color: colors.mutedForeground },
  metadataValue: { marginTop: spacing.xxs, fontWeight: 500, overflowWrap: 'anywhere' },
  roleBadge: {
    display: 'inline-flex',
    borderWidth: dimensions.borderThin,
    borderStyle: 'solid',
    borderColor: colors.foregroundMediumBorder,
    backgroundColor: colors.primary,
    paddingInline: '0.625rem',
    paddingBlock: '0.125rem',
    fontFamily: fonts.mono,
    fontSize: '0.75rem',
    fontWeight: 600,
    color: colors.brandInk,
  },
  coverageLink: {
    display: 'flex',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.lg,
    borderWidth: dimensions.borderThin,
    borderStyle: 'solid',
    borderColor: { default: colors.foreground, ':hover': colors.primary },
    backgroundColor: colors.card,
    padding: spacing.pageGutter,
    transitionProperty: 'border-color, background-color',
    transitionDuration: { default: timings.fast, [motion.reduced]: '0s' },
    boxShadow: { ':focus-visible': `0 0 0 2px ${colors.ring}` },
  },
  coverageIcon: {
    display: 'grid',
    width: spacing.xxl,
    height: spacing.xxl,
    flexShrink: 0,
    placeItems: 'center',
    borderWidth: dimensions.borderThin,
    borderStyle: 'solid',
    borderColor: colors.foreground,
    backgroundColor: colors.brandMint,
    color: colors.brandInk,
  },
  icon: { width: spacing.md, height: spacing.md },
  coverageTitle: { display: 'block', fontWeight: 600 },
  coverageDescription: { display: 'block', marginTop: spacing.xxs, fontSize: '0.875rem', color: colors.mutedForeground },
  coverageText: { minWidth: 0, flexGrow: 1, flexShrink: 1, flexBasis: '0%' },
  coverageArrow: { flexShrink: 0 },
  barbarizadorLink: {
    display: 'flex',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.lg,
    borderWidth: dimensions.borderThin,
    borderStyle: 'solid',
    backgroundColor: colors.card,
    padding: spacing.pageGutter,
    borderColor: { default: colors.foreground, ':hover': colors.primary },
    boxShadow: { ':focus-visible': `0 0 0 2px ${colors.ring}` },
  },
  barbarizadorIcon: {
    display: 'grid',
    width: spacing.xxl,
    height: spacing.xxl,
    flexShrink: 0,
    placeItems: 'center',
    borderWidth: dimensions.borderThin,
    borderStyle: 'solid',
    borderColor: colors.foreground,
    backgroundColor: colors.brandPink,
    color: colors.brandInk,
  },
  shortcutsHeading: {
    position: 'absolute',
    width: '1px',
    height: '1px',
    padding: 0,
    margin: '-1px',
    overflow: 'hidden',
    clip: 'rect(0, 0, 0, 0)',
    whiteSpace: 'nowrap',
    borderWidth: 0,
  },
  actionList: {
    display: 'grid',
    gridTemplateColumns: { default: 'minmax(0, 1fr)', [breakpoints.small]: 'repeat(2, minmax(0, 1fr))' },
    gap: dimensions.borderThin,
    marginTop: spacing.xl,
    borderWidth: dimensions.borderThin,
    borderStyle: 'solid',
    borderColor: colors.foreground,
    backgroundColor: colors.foreground,
  },
  actionItem: { backgroundColor: colors.background },
  lastActionItem: { gridColumnStart: 1, gridColumnEnd: -1 },
  actionLink: {
    display: 'flex',
    height: '100%',
    alignItems: 'flex-start',
    gap: spacing.pageGutter,
    padding: spacing.lg,
    transitionProperty: 'background-color',
    transitionDuration: { default: timings.fast, [motion.reduced]: '0s' },
    outlineStyle: { ':focus-visible': 'none' },
    boxShadow: { ':focus-visible': `inset 0 0 0 2px ${colors.ring}` },
  },
  actionIcon: {
    display: 'grid',
    width: spacing.xxl,
    height: spacing.xxl,
    flexShrink: 0,
    placeItems: 'center',
    borderWidth: dimensions.borderThin,
    borderStyle: 'solid',
    borderColor: colors.foreground,
    color: colors.brandInk,
  },
  actionPrimaryIcon: { backgroundColor: colors.primary },
  actionCyanIcon: { backgroundColor: colors.brandCyan },
  actionOrangeIcon: { backgroundColor: colors.brandOrange },
  actionMintIcon: { backgroundColor: colors.brandMint },
  actionCoralIcon: { backgroundColor: colors.brandCoral },
  actionPrimaryHover: { backgroundColor: { ':hover': colors.primarySubtle } },
  actionCyanHover: { backgroundColor: { ':hover': colors.brandCyanSubtle } },
  actionOrangeHover: { backgroundColor: { ':hover': colors.brandOrangeSubtle } },
  actionMintHover: { backgroundColor: { ':hover': colors.brandMintSubtle } },
  actionCoralHover: { backgroundColor: { ':hover': colors.brandCoralSubtle } },
  actionTitle: {
    display: 'block',
    fontSize: '1.25rem',
    fontWeight: 600,
    textDecorationLine: { default: 'none', [stylex.when.ancestor(':hover')]: 'underline' },
    textDecorationThickness: '2px',
    textUnderlineOffset: '4px',
  },
  actionDescription: { display: 'block', marginTop: spacing.xs, color: colors.mutedForeground },
  actionText: { minWidth: 0, flexGrow: 1, flexShrink: 1, flexBasis: '0%' },
  actionArrow: { marginTop: spacing.xxs, flexShrink: 0 },
});

type ActionTone = 'primary' | 'cyan' | 'orange' | 'mint' | 'coral';
const actionTones = {
  primary: { icon: styles.actionPrimaryIcon, hover: styles.actionPrimaryHover },
  cyan: { icon: styles.actionCyanIcon, hover: styles.actionCyanHover },
  orange: { icon: styles.actionOrangeIcon, hover: styles.actionOrangeHover },
  mint: { icon: styles.actionMintIcon, hover: styles.actionMintHover },
  coral: { icon: styles.actionCoralIcon, hover: styles.actionCoralHover },
};

export default function Dashboard() {
  const { role } = useAuth();
  const [params] = useSearchParams();
  if (canAccessFacodiRoute(role, 'editor') && params.get('view') === 'coverage') {
    return <Suspense fallback={<PageState loading />}><EducationalCoverageDashboard /></Suspense>;
  }
  return <LearnerDashboard />;
}

const SECONDARY_WAIT_MS = 800;

function LearnerDashboard() {
  const { t } = useTranslation();
  const { user, role } = useAuth();
  const { hash } = useLocation();
  const recent = useMySequences();
  const [waitElapsed, setWaitElapsed] = useState(false);
  // Give the shared recent-study request a head start. A slow connection or a
  // direct link to a section must never hold the rest of the dashboard hostage.
  const showSecondary = !!hash || !recent.isPending || waitElapsed;
  useEffect(() => {
    if (showSecondary) return;
    const timeout = window.setTimeout(() => setWaitElapsed(true), SECONDARY_WAIT_MS);
    return () => window.clearTimeout(timeout);
  }, [showSecondary]);
  const name = typeof user?.user_metadata.full_name === 'string' ? user.user_metadata.full_name.trim() : '';
  const links: { to: string; title: string; description: string; icon: LucideIcon; tone: ActionTone }[] = [
    { to: '/courses', title: t('nav.courses'), description: t('dashboard.catalog'), icon: BookOpen, tone: 'primary' },
    { to: '/my/profile', title: t('nav.profile'), description: t('dashboard.account'), icon: UserRound, tone: 'cyan' },
    { to: '/suggest#suggest-history', title: t('suggest.history'), description: t('dashboard.suggestions'), icon: Lightbulb, tone: 'orange' },
    ...(canAccessFacodiRoute(role, 'editor') ? [{ to: '/editor', title: t('nav.editor'), description: t('dashboard.editor'), icon: PenSquare, tone: 'mint' as const }] : []),
    ...(role === 'admin' ? [{ to: '/admin', title: t('nav.admin'), description: t('dashboard.admin'), icon: ShieldCheck, tone: 'coral' as const }] : []),
  ];
  return <>
    <header {...stylex.props(styles.hero)}>
      <h1 {...stylex.props(styles.heroHeading)}>{t('nav.dashboard')}</h1>
      <p {...stylex.props(styles.description)}>{name ? t('dashboard.welcome', { name }) : t('dashboard.description')}</p>
      {!name && <p><Link to="/my/profile" {...stylex.props(styles.addName)}>{t('dashboard.addName')}</Link></p>}
      <dl {...stylex.props(styles.metadata)}>
        <div><dt {...stylex.props(styles.metadataLabel)}>{t('auth.email')}</dt><dd {...stylex.props(styles.metadataValue)}>{user?.email}</dd></div>
        <div><dt {...stylex.props(styles.metadataLabel)}>{t('dashboard.role')}</dt><dd {...stylex.props(styles.metadataValue)}><span {...stylex.props(styles.roleBadge)}>{t(`roles.${role}`)}</span></dd></div>
      </dl>
    </header>
    {canAccessFacodiRoute(role, 'editor') && <Link to="/my?view=coverage" {...stylex.props(styles.coverageLink)}>
      <span aria-hidden="true" {...stylex.props(styles.coverageIcon)}><BookOpen {...stylex.props(styles.icon)} /></span>
      <span {...stylex.props(styles.coverageText)}><span {...stylex.props(styles.coverageTitle)}>{t('coverage.title')}</span><span {...stylex.props(styles.coverageDescription)}>{t('coverage.description')}</span></span>
      <ArrowUpRight {...stylex.props(styles.coverageArrow)} aria-hidden="true"/>
    </Link>}
    <ContinueLearning xstyle={styles.section} />
    <PreparationGoalOverview />
    <InstallAppPrompt variant="card" xstyle={styles.installPrompt} />
    <Link to="/my/barbarizadores" {...stylex.props(styles.barbarizadorLink)}>
      <span aria-hidden="true" {...stylex.props(styles.barbarizadorIcon)}><Target {...stylex.props(styles.icon)} /></span>
      <span {...stylex.props(styles.coverageText)}><span {...stylex.props(styles.coverageTitle)}>{t('barbarizador.title')}</span><span {...stylex.props(styles.coverageDescription)}>{t('barbarizador.description')}</span></span>
      <ArrowUpRight {...stylex.props(styles.coverageArrow)} aria-hidden="true" />
    </Link>
    {showSecondary ? <>
      <StudySectionIndex label={t('dashboard.shortcuts')} sections={[
        { hash: '#my-course', label: t('myCourse.eyebrow'), icon: BookOpen, visible: Boolean(user) },
        { hash: '#dashboard-sequences', label: t('sequences.overviewTitle'), icon: ListVideo },
        { hash: '#dashboard-lab-progress', label: t('labChallenges.overviewTitle'), icon: FlaskConical, visible: Boolean(user && !user.is_anonymous) },
        { hash: '#dashboard-notebook', label: t('notes.overviewTitle'), icon: NotebookPen },
        { hash: '#dashboard-milestones', label: t('milestones.title'), icon: Flag },
      ]} />
      <MyCourse xstyle={styles.section} />
      <LearnerDiscoveryOverview />
      <SequenceOverview />
      <CommunityProgressOverview />
      <LabProgressOverview />
      <IfesProgressOverview />
      <NotebookOverview />
      <CommunityReviewOverview />
      <StudyMilestones />
      <MonthlyChallenge xstyle={styles.section} />
      <DiscoveryAlbum xstyle={styles.section} />
    </> : <PageState compact loading />}
    <section aria-labelledby="dashboard-shortcuts">
      <h2 id="dashboard-shortcuts" {...stylex.props(styles.shortcutsHeading)}>{t('dashboard.shortcuts')}</h2>
      <ul {...stylex.props(styles.actionList)}>
        {links.map(({ to, title, description, icon: Icon, tone }, index) => <li key={to} {...stylex.props(styles.actionItem, index === links.length - 1 && links.length % 2 === 1 && styles.lastActionItem)}>
          <Link to={to} {...stylex.props(styles.actionLink, actionTones[tone].hover)}>
            <span aria-hidden="true" {...stylex.props(styles.actionIcon, actionTones[tone].icon)}><Icon {...stylex.props(styles.icon)} strokeWidth={1.75} /></span>
            <span {...stylex.props(styles.actionText)}><span {...stylex.props(styles.actionTitle)}>{title}</span><span {...stylex.props(styles.actionDescription)}>{description}</span></span>
            <ArrowUpRight {...stylex.props(styles.actionArrow)} aria-hidden="true" />
          </Link>
        </li>)}
      </ul>
    </section>
  </>;
}
