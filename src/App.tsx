import { MY_ROUTES, LEGACY_MY_ROUTES } from '@/shared/lib/navigation';
import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import FacodiLayout from '@/components/layout/FacodiLayout';
import ProtectedRoute from '@/components/auth/ProtectedRoute';
import { PageState } from '@/components/layout/PageState';
import { PersonalLayout } from '@/components/layout/PersonalLayout';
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
const LabFormulas = lazy(() => import('@/pages/LabFormulas'));
const Resources = lazy(() => import('@/pages/Resources'));
const Culture = lazy(() => import('@/pages/Culture'));
const Sequences = lazy(() => import('@/pages/Sequences'));
const Prepara = lazy(() => import('@/pages/Prepara'));
const SequenceDetails = lazy(() => import('@/pages/SequenceDetails'));
const About = lazy(() => import('@/pages/About'));
const Community = lazy(() => import('@/pages/Community'));
const News = lazy(() => import('@/pages/News'));
const NewsArticle = lazy(() => import('@/pages/NewsArticle'));
const Person = lazy(() => import('@/pages/Person'));
const EditorPublications = lazy(() => import('@/pages/EditorPublications'));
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
      <Route path="/labs/formulas" element={<LabFormulas key={sessionKey} />} />
      <Route path="/resources" element={<Resources key={sessionKey} />} />
      <Route path="/cultura" element={<Culture key={sessionKey} />} />
      <Route path="/resources/:slug" element={<ResourceDetails key={sessionKey} />} />
      <Route path="/sequences" element={<Sequences key={sessionKey} />} />
      <Route path="/prepara" element={<Prepara key={sessionKey} />} />
      <Route path="/sequences/:slug" element={<SequenceDetails key={sessionKey} />} />
      <Route path="/notes" element={loading ? <PageState loading /> : hasAccount ? <PersonalRedirect to={MY_ROUTES.notes} /> : <Notebook key={sessionKey} />} />
      {Object.entries(LEGACY_MY_ROUTES).map(([from, to]) => <Route key={from} path={from} element={<PersonalRedirect to={to} />} />)}
      <Route path="/about" element={<About />} />
      <Route path="/community" element={<Community />} />
      <Route path="/news" element={<News key={sessionKey} />} />
      <Route path="/news/:slug" element={<NewsArticle key={sessionKey} />} />
      <Route path="/people/:slug" element={<Person key={sessionKey} />} />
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
        <Route path="/editor/publications" element={<EditorPublications />} />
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
