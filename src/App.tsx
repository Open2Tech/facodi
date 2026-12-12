import { useTranslation } from 'react-i18next';
import { MY_ROUTES, LEGACY_MY_ROUTES } from '@/shared/lib/navigation';
import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes, Outlet, NavLink, useLocation } from 'react-router-dom';
import FacodiLayout from '@/components/layout/FacodiLayout';
import ProtectedRoute from '@/components/auth/ProtectedRoute';
import { PageState } from '@/components/layout/PageState';
import { useAuth } from '@/features/auth/useAuth';
import { LEGAL_DOCUMENTS, legalPath } from '@/components/legal/legalDocuments';

const Home = lazy(() => import('@/pages/Home'));
const Courses = lazy(() => import('@/pages/Courses'));
const ModuleDetails = lazy(() => import('@/pages/ModuleDetails'));
const HowItWorks = lazy(() => import('@/pages/HowItWorks'));
const CourseDetails = lazy(() => import('@/pages/CourseDetails'));
const ResourceDetails = lazy(() => import('@/pages/ResourceDetails'));
const UnitDetails = lazy(() => import('@/pages/UnitDetails'));
const Units = lazy(() => import('@/pages/Units'));
const Labs = lazy(() => import('@/pages/Labs'));
const Resources = lazy(() => import('@/pages/Resources'));
const Culture = lazy(() => import('@/pages/Culture'));
const Sequences = lazy(() => import('@/pages/Sequences'));
const SequenceDetails = lazy(() => import('@/pages/SequenceDetails'));
const About = lazy(() => import('@/pages/About'));
const Community = lazy(() => import('@/pages/Community'));
const CommunityJoin = lazy(() => import('@/pages/CommunityJoin'));
const EditorCommunity = lazy(() => import('@/pages/EditorCommunity'));
const Notebook = lazy(() => import('@/pages/Notebook'));
const Login = lazy(() => import('@/pages/Login'));
const AuthCallback = lazy(() => import('@/pages/AuthCallback'));
const ResetPassword = lazy(() => import('@/pages/ResetPassword'));
const Dashboard = lazy(() => import('@/pages/Dashboard'));
const Barbarizador = lazy(() => import('@/pages/Barbarizador'));
const Profile = lazy(() => import('@/pages/Profile'));
const Editor = lazy(() => import('@/pages/Editor'));
const EditorCulture = lazy(() => import('@/pages/EditorCulture'));
const EditorStudyPaths = lazy(() => import('@/pages/EditorStudyPaths'));
const EditorSequenceOrder = lazy(() => import('@/pages/EditorSequenceOrder'));
const EditorCourseQuality = lazy(() => import('@/pages/EditorCourseQuality'));
const PlaylistSubmit = lazy(() => import('@/pages/PlaylistSubmit'));
const EditorPlaylists = lazy(() => import('@/pages/EditorPlaylists'));
const EditorProjectCredits = lazy(() => import('@/pages/EditorProjectCredits'));
const EditorEmailTemplates = lazy(() => import('@/pages/EditorEmailTemplates'));
const SuggestResource = lazy(() => import('@/pages/SuggestResource'));
const EditorSuggestions = lazy(() => import('@/pages/EditorSuggestions'));

const Admin = lazy(() => import('@/pages/Admin'));
const NotFound = lazy(() => import('@/pages/NotFound'));
const LegalPage = lazy(() => import('@/pages/LegalPage'));

/** Legacy listing URLs keep their filters when moved to the unified catalog. */
function LegacyModulesRedirect() {
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  params.set('type', 'module');
  return <Navigate to={'/resources?' + params.toString()} replace />;
}

function PersonalRedirect({ to }: { to: string }) {
  const { search, hash, state } = useLocation();
  return <Navigate to={{ pathname: to, search, hash }} state={state} replace />;
}

function PersonalLayout() {
  const { t } = useTranslation();
  const links = [
    [MY_ROUTES.overview, 'nav.personalOverview'],
    [MY_ROUTES.barbarizers, 'barbarizador.title'],
    [MY_ROUTES.notes, 'nav.notes'],
    [MY_ROUTES.profile, 'nav.profile'],
  ] as const;
  return <>
    <nav aria-label={t('nav.dashboard')} className="mb-6 flex flex-wrap gap-1 border-b border-border pb-2">
      {links.map(([to, label]) => <NavLink key={to} to={to} end className={({ isActive }) =>
        `inline-flex min-h-11 items-center px-3 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring ${isActive ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'}`
      }>{t(label)}</NavLink>)}
    </nav>
    <Suspense fallback={<PageState loading />}><Outlet /></Suspense>
  </>;
}

export function AppRoutes() {
  const { user, role, loading } = useAuth();
  const hasAccount = !!user && !user.is_anonymous;
  const sessionKey = `${user?.id ?? 'public'}:${role}`;
  return <Suspense fallback={<PageState loading />}><Routes>
    <Route element={<FacodiLayout />}>
      <Route index element={loading ? <PageState loading /> : hasAccount ? <PersonalRedirect to={MY_ROUTES.overview} /> : <Home key={sessionKey} />} />
      <Route path="/courses" element={<Courses key={sessionKey} />} />
      <Route path="/courses/:slug" element={<CourseDetails key={sessionKey} />} />
      <Route path="/courses/:slug/units/:unit" element={<UnitDetails key={sessionKey} />} />
      <Route path="/units" element={<Units key={sessionKey} />} />
      <Route path="/modules" element={<LegacyModulesRedirect />} />
      <Route path="/modules/:slug" element={<ModuleDetails key={sessionKey} />} />
      <Route path="/how-it-works" element={<HowItWorks />} />
      <Route path="/labs" element={<Labs key={sessionKey} />} />
      <Route path="/resources" element={<Resources key={sessionKey} />} />
      <Route path="/cultura" element={<Culture key={sessionKey} />} />
      <Route path="/resources/:slug" element={<ResourceDetails key={sessionKey} />} />
      <Route path="/sequences" element={<Sequences key={sessionKey} />} />
      <Route path="/sequences/:slug" element={<SequenceDetails key={sessionKey} />} />
      <Route path="/notes" element={loading ? <PageState loading /> : hasAccount ? <PersonalRedirect to={MY_ROUTES.notes} /> : <Notebook key={sessionKey} />} />
      {Object.entries(LEGACY_MY_ROUTES).map(([from, to]) => <Route key={from} path={from} element={<PersonalRedirect to={to} />} />)}
      <Route path="/about" element={<About />} />
      <Route path="/community" element={<Community />} />
      {LEGAL_DOCUMENTS.map(document => <Route key={document} path={legalPath(document)} element={<LegalPage document={document} />} />)}
      <Route path="/login" element={<Login />} />
      <Route path="/auth/callback" element={<AuthCallback />} />
      <Route path="/auth/reset-password" element={<ResetPassword />} />
      <Route path="/auth" element={<Navigate to="/login" replace />} />
      <Route path="/facodi" element={<Navigate to="/courses" replace />} />
      <Route element={<ProtectedRoute key={sessionKey} />}>
        <Route element={<PersonalLayout />}>
          <Route path={MY_ROUTES.overview} element={<Dashboard />} />
          <Route path={MY_ROUTES.barbarizers} element={<Barbarizador />} />
          <Route path={MY_ROUTES.profile} element={<Profile />} />
          <Route path={MY_ROUTES.notes} element={<Notebook />} />
        </Route>
        <Route path="/playlists/submit" element={<PlaylistSubmit />} />
        <Route path="/community/join" element={<CommunityJoin />} />
        <Route path="/suggest" element={<SuggestResource />} />
      </Route>
      <Route element={<ProtectedRoute key={sessionKey} required="editor" />}>
        <Route path="/editor" element={<Editor />} />
        <Route path="/editor/culture" element={<EditorCulture />} />
        <Route path="/editor/study-paths" element={<EditorStudyPaths />} />
        <Route path="/editor/sequence-order" element={<EditorSequenceOrder />} />
        <Route path="/editor/course-quality" element={<EditorCourseQuality />} />
        <Route path="/editor/knowledge-factory" element={<Navigate to="/editor" replace />} />
        <Route path="/editor/project-credits" element={<EditorProjectCredits />} />
        <Route path="/editor/email-templates" element={<EditorEmailTemplates />} />
        <Route path="/editor/community" element={<EditorCommunity />} />
        <Route path="/editor/playlists" element={<EditorPlaylists />} />
        <Route path="/editor/suggestions" element={<EditorSuggestions />} />
      </Route>
      <Route element={<ProtectedRoute key={sessionKey} required="admin" />}><Route path="/admin" element={<Admin />} /></Route>
      <Route path="*" element={<NotFound />} />
    </Route>
  </Routes></Suspense>;
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
