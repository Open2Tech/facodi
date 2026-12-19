import { LearningDetailHeader, LearningSectionHeading } from '@/components/layout/LearningDetailHeader';
import { StudySectionIndex } from '@/components/layout/StudySectionIndex';
import { SectionLink } from '@/components/layout/SectionLink';
import { sequenceLabKinds } from '@/entities/sequence/labCatalog';
import { readSequenceStudyGuide } from '@/entities/sequence/sequenceStudyGuide';
import { useEffect, useRef, useState } from 'react';
import { PageSeo, NoIndex } from '@/components/layout/PageSeo';
import { sequenceMeta } from '@/shared/seo/seo';
import { ArrowRight, ArrowUpRight, BookOpen, Check, ChevronRight, FlaskConical, Gauge, GraduationCap, ListVideo, LogIn, Maximize2, Minimize2, NotebookPen, RotateCcw, Target } from 'lucide-react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useAuth } from '@/features/auth/useAuth';
import { useSequence, useSequenceProgress } from '@/features/sequences/useSequences';
import { completedCount, nextItem, filterSequenceLessons, sequenceStudyDuration, type LessonFilter, type SequenceItem } from '@/entities/sequence/sequence';
import { formatDuration, youtubePlaylistIdFromUrl, type VideoInfo } from '@/entities/course/video';
import { nativeStudyModulePath, unitPath } from '@/entities/course/course.paths';
import { catalogReturnLinkState, catalogReturnPath, safeExternalUrl } from '@/shared/lib/navigation';
import { PageState } from '@/components/layout/PageState';
import { LearningContext } from '@/components/learning/LearningPathGuide';
import { ShareButton } from '@/components/share/ShareButton';
import { ShareAchievementButton } from '@/components/share/ShareAchievementButton';
import { useResource } from '@/features/library/useLibrary';
import { useLinkedCatalogAssets } from '@/features/courses/queries/useLinkedCatalogAssets';
import { TypeBadge } from '@/components/catalog/TypeBadge';
import { VideoThumbnail } from '@/components/resource/VideoCard';
import { YouTubePlayer } from '@/components/resource/YouTubePlayer';
import { PlaybackNavigation } from '@/components/resource/PlaybackNavigation';
import { StudyVideo } from '@/components/resource/StudyVideo';
import { StudyNotesReview } from '@/components/notes/StudyNotesReview';
import { useNotebook } from '@/features/notes/useNotebook';
import { noteCountsByResource, type StudyNoteContextResource } from '@/entities/notes/studyNoteContext';
import { CreatorVideoReflection } from '@/components/resource/CreatorVideoReflection';
import { SequenceCompanionGuide } from '@/components/sequence/SequenceCompanionGuide';
import { SequenceProgress } from '@/components/sequence/SequenceProgress';
import { SequenceLabs } from '@/components/sequence/SequenceLabs';
import { VisualSchematic } from '@/components/sequence/VisualSchematic';
import { ConceptDiagram } from '@/components/sequence/ConceptDiagram';
import { ScientificPlot } from '@/components/sequence/ScientificPlot';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { plainText } from '@/shared/lib/text';
import { cn } from '@/lib/utils';
import { useContextSearchParams } from '@/shared/hooks/useContextSearchParams';
import * as stylex from '@stylexjs/stylex';
import { spacing } from '@/shared/design/constants.stylex';

const actionStyles = stylex.create({
  afterContent: { marginTop: spacing.md },
});

/** Positions closer than this to the start are not worth resuming from. */
const RESUME_MIN_SECONDS = 15;
/** How far playback must move before the position is saved again. */
const SAVE_EVERY_SECONDS = 20;

const infoOf = (item: SequenceItem): VideoInfo => ({
  youtubeId: item.youtubeId, thumbnail: item.thumbnail, durationSeconds: item.durationSeconds ?? null, uploadDate: null, channel: item.channel,
  reviewScope: null, fullReviewed: false, licenseVerified: false,
});

/** Keep the selected row visible without moving the document or keyboard focus. */
function revealActiveLesson(row: HTMLLIElement | null) {
  const list = row?.parentElement;
  if (!row || !list) return;
  const item = row.getBoundingClientRect();
  const viewport = list.getBoundingClientRect();
  const top = viewport.top + list.clientTop;
  const bottom = top + list.clientHeight;
  if (item.top < top) list.scrollTop += item.top - top;
  else if (item.bottom > bottom) list.scrollTop += item.bottom - bottom;
}

export default function SequenceDetails() {
  const { slug = '' } = useParams();
  const { t } = useTranslation();
  const {user,loading:authLoading}=useAuth();
  const labUserId=!authLoading&&!user?.is_anonymous?user?.id:undefined;
  const location = useLocation();
  const navigate = useNavigate();
  const query = useSequence(slug);
  // Resolve explicit native guides in parallel without blocking regular sequence playback.
  const legacyPlaylist = useResource(slug, !!slug);
  const readings = useLinkedCatalogAssets(query.data?.id, 'external_resource');
  const progress = useSequenceProgress(query.data?.id);
  const [params, setParams] = useContextSearchParams();
  const [focusedLesson, setFocusedLesson] = useState<string | null>(null);
  const [advancingVideo, setAdvancingVideo] = useState<string | null>(null);
  const [lessonFilters, setLessonFilters] = useState<{ slug: string; search: string; filter: LessonFilter }>({ slug: '', search: '', filter: 'all' });
  const [focusSlug, setFocusSlug] = useState<string | null>(null);
  const focusMode = focusSlug === slug;
  const [playback, setPlayback] = useState<{ slug: string; videoId: string } | null>(null);
  const saved = useRef(new Map<string, number>());
  const notebook = useNotebook();

  const hash = location.hash;
  const anchorReady = query.data?.slug === slug
    && (hash === '#sequence-guide' || hash === '#sequence-labs'
      ? legacyPlaylist.data?.id === query.data?.id
      : hash === '#sequence-readings' ? Boolean(readings.data?.length) : true);
  useEffect(() => {
    if (!anchorReady || !hash.startsWith('#sequence-')) return;
    const frame = requestAnimationFrame(() => document.getElementById(hash.slice(1))?.scrollIntoView());
    return () => cancelAnimationFrame(frame);
  }, [anchorReady, hash, slug]);

  const nativeModule = legacyPlaylist.data?.object_type === 'playlist'
    ? nativeStudyModulePath(legacyPlaylist.data.metadata) : null;
  if (nativeModule) return <Navigate to={nativeModule + location.search + location.hash} state={location.state} replace />;
  if (query.isPending) return <PageState loading />;
  if (query.error) return <PageState title={t('common.error')} description={query.error.message} retry={() => void query.refetch()} />;
  if (!query.data) {
    if (legacyPlaylist.isPending) return <PageState loading />;
    if (legacyPlaylist.error) return <PageState title={t('common.error')} description={legacyPlaylist.error.message} retry={() => void legacyPlaylist.refetch()} />;
    const resource = legacyPlaylist.data;
    const metadata = resource?.metadata;
    const redirectsToSequence = metadata && typeof metadata === 'object' && !Array.isArray(metadata)
      && (metadata.playlist_type === 'facodi_owned_editorial_sequence' || metadata.canonical_playlist_slug);
    // The Odoo mirror used the sequence route for public YouTube playlists as well.
    if (resource?.object_type === 'playlist' && resource.source_type === 'youtube'
      && youtubePlaylistIdFromUrl(resource.source_url) && !redirectsToSequence) {
      return <Navigate to={`/resources/${encodeURIComponent(slug)}${location.search}${location.hash}`} state={location.state} replace />;
    }
    return <><NoIndex /><PageState title={t('common.notFound')} description={t('common.notFoundDescription')} /></>;
  }

  const sequence = query.data;
  // Preserve bookmarks while canonicalizing duplicate video sequences.
  // The SQL RPC resolves only explicit, public editorial alias metadata.
  if (sequence.slug !== slug) {
    const search = params.toString();
    return <Navigate to={`/sequences/${encodeURIComponent(sequence.slug)}${search ? `?${search}` : ''}${location.hash}`} state={location.state} replace />;
  }
  const activeUnit = sequence.units.find(unit => unit.courseSlug === params.get('course') && (unit.unitSlug === params.get('unit') || unit.unitCode === params.get('unit')));
  const items = sequence.items;
  const rows = progress.data ?? new Map();
  const progressReady = !progress.signedIn || progress.isSuccess;
  const done = completedCount(items, rows);
  const studyTime = sequenceStudyDuration(items, rows);
  const canFilterProgress = progress.signedIn && progressReady && !progress.isError;
  const lessonSearch = lessonFilters.slug === slug ? lessonFilters.search : '';
  const lessonFilter = lessonFilters.slug === slug && canFilterProgress ? lessonFilters.filter : 'all';
  const visibleLessons = filterSequenceLessons(items, rows, lessonSearch, lessonFilter);
  const setLessonFilter = (search: string, filter: LessonFilter) => setLessonFilters({ slug, search, filter });
  const resumeItem = nextItem(items, rows);
  // A recovering progress query must not replace the lesson the learner is already watching.
  const selected = items.find(item => item.videoId === params.get('v'))
    ?? (playback?.slug === slug ? items.find(item => item.videoId === playback.videoId) : undefined)
    ?? resumeItem;
  const keepPlaying = playback?.slug === slug && playback.videoId === selected?.videoId;
  const selectedIndex = selected ? items.indexOf(selected) : -1;
  const previous = selectedIndex > 0 ? items[selectedIndex - 1] : null;
  const following = selectedIndex >= 0 ? items[selectedIndex + 1] ?? null : null;
  const selectedRow = selected ? rows.get(selected.videoId) : undefined;
  const resumeAt = selectedRow && !selectedRow.completedAt && selectedRow.lastPosition >= RESUME_MIN_SECONDS ? selectedRow.lastPosition : null;
  const returnParams = new URLSearchParams(params);
  if (selected && returnParams.get('v') !== selected.videoId) {
    returnParams.set('v', selected.videoId);
  }
  const sequenceReturn = `${location.pathname}${returnParams.size ? `?${returnParams}` : ''}${location.hash}`;

  const noteCounts = noteCountsByResource(notebook.all);
  const noteResources: StudyNoteContextResource[] = items.filter(item => item.slug).map(item => ({
    id: item.videoId, title: item.title,
    path: `/sequences/${encodeURIComponent(sequence.slug)}?v=${encodeURIComponent(item.videoId)}`,
    scope: 'open', timed: true,
  }));

  function startPlayback(videoId: string) {
    setPlayback({ slug, videoId });
    void progress.start(videoId);
  }

  function select(videoId: string, focusPlayer = true) {
    if (selected?.videoId !== videoId) {
      setFocusedLesson(focusPlayer ? videoId : null);
      if (focusPlayer && !items.some(item => item.videoId === videoId && item.youtubeId)) {
        document.getElementById('sequence-lessons')?.focus({ preventScroll: true });
      }
      if (keepPlaying && items.some(item => item.videoId === videoId && item.youtubeId)) startPlayback(videoId);
      else setPlayback(null);
    }
    setParams(next => {
      if (selected?.videoId !== videoId) next.delete('t');
      next.set('v', videoId);
      return next;
    });
  }
  function selectWithKeyboard(item: SequenceItem) {
    if (progress.toggle.isPending || progress.reset.isPending) return;
    select(item.videoId, true);
  }
  function toggle(item: SequenceItem) {
    if (progress.toggle.isPending || progress.reset.isPending) return;
    const completed = !rows.get(item.videoId)?.completedAt;
    // Pin the current lesson so marking it done does not swap the player underneath the learner.
    if (selected) select(selected.videoId, false);
    progress.toggle.mutate({ videoId: item.videoId, completed }, {
      onError: () => toast.error(t('sequences.saveFailed')),
    });
  }
  function completeAndContinue() {
    if (!selected || !following || selectedRow?.completedAt || !progress.signedIn || !progressReady
      || progress.isError || progress.toggle.isPending || progress.reset.isPending) return;
    // Keep this lesson pinned while the optimistic update is being saved.
    setAdvancingVideo(selected.videoId);
    select(selected.videoId, false);
    progress.toggle.mutate({ videoId: selected.videoId, completed: true }, {
      onError: () => toast.error(t('sequences.saveFailed')),
      onSettled: () => setAdvancingVideo(null),
      onSuccess: () => {
        // A successful save must not pull the learner away from a lesson or page they chose meanwhile.
        const current = new URLSearchParams(window.location.search);
        if (window.location.pathname !== location.pathname || current.get('v') !== selected.videoId) return;
        current.delete('t');
        current.set('v', following.videoId);
        setFocusedLesson(following.videoId);
        if (!following.youtubeId) document.getElementById('sequence-lessons')?.focus({ preventScroll: true });
        if (keepPlaying && following.youtubeId) startPlayback(following.videoId);
        else setPlayback(null);
        void navigate({ pathname: location.pathname, search: '?' + current.toString(), hash: window.location.hash },
          { replace: true, preventScrollReset: true, state: location.state });
      },
    });
  }

  function trackTime(videoId: string, seconds: number) {
    const last = saved.current.get(videoId) ?? rows.get(videoId)?.lastPosition ?? 0;
    if (Math.abs(seconds - last) < SAVE_EVERY_SECONDS) return;
    saved.current.set(videoId, seconds);
    void progress.savePosition(videoId, seconds);
  }

  const description = plainText(sequence.description);
  const resourceMetadata = legacyPlaylist.data?.id === sequence.id ? legacyPlaylist.data.metadata : null;
  const { goals, topics, activity, criteria } = readSequenceStudyGuide(resourceMetadata);
  const hasGuide = Boolean(goals.length || topics.length || activity || criteria);
  const guideLabel = t(goals.length ? 'resource.objectives' : topics.length ? 'objectTypes.topic' : 'studyModules.practice');
  const diagram = resourceMetadata && typeof resourceMetadata === 'object' && !Array.isArray(resourceMetadata)
    ? resourceMetadata.concept_diagram_v1 : null;
  return <article>
    <PageSeo {...sequenceMeta(sequence, { sequences: t('sequences.title') })} />
    <nav aria-label={t('unit.breadcrumb')} className="mb-8 text-sm">
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-muted-foreground [&>li]:min-w-0 [&>li]:max-w-full [&>li]:[overflow-wrap:anywhere]">
        {activeUnit ? <>
          <li><Link className="underline underline-offset-4 hover:text-foreground" to="/courses">{t('nav.courses')}</Link></li>
          <li aria-hidden="true"><ChevronRight className="h-3.5 w-3.5" /></li>
          <li><Link className="underline underline-offset-4 hover:text-foreground" to={'/courses/' + encodeURIComponent(activeUnit.courseSlug)}>{activeUnit.courseCode}</Link></li>
          <li aria-hidden="true"><ChevronRight className="h-3.5 w-3.5" /></li>
          <li><Link className="font-semibold underline underline-offset-4 hover:text-foreground" to={unitPath(activeUnit.courseSlug, activeUnit.unitSlug) + '#unit-study-path'}>{activeUnit.unitTitle}</Link></li>
        </> : <li><Link className="underline underline-offset-4 hover:text-foreground" to={catalogReturnPath(location.state, '/sequences')} state={catalogReturnLinkState(location.state, '/sequences')}>{t('sequences.title')}</Link></li>}
        <li aria-hidden="true"><ChevronRight className="h-3.5 w-3.5" /></li>
        <li aria-current="page" className="text-foreground">{sequence.title}</li>
      </ol>
    </nav>
    <div className={cn(focusMode && selected && "hidden")}>
    <LearningDetailHeader kind="sequence" title={sequence.title} beforeTitle={<><p className="mb-5 flex flex-wrap items-center gap-2">
          <TypeBadge type="playlist" label={t('objectTypes.playlist')} className="border border-foreground" />
          <span className="border border-foreground bg-brand-pink px-2.5 py-1 font-mono text-xs font-semibold uppercase text-brand-ink">{t('sequences.lessons', { count: items.length })}</span>
          {sequence.language && <span className="border border-input px-2 py-1 font-mono text-xs uppercase">{sequence.language}</span>}
        </p></>}
      aside={<section aria-labelledby="sequence-progress" className="border border-foreground border-t-4 border-t-brand-pink bg-card p-5">
        <h2 id="sequence-progress" tabIndex={-1} className="scroll-mt-28 text-sm font-semibold">{t('sequences.yourProgress')}</h2>
        {!progress.signedIn ? <>
          <p className="mt-2 text-sm text-muted-foreground">{t('sequences.guest')}</p>
          <Button asChild size="sm" className="mt-4"><Link to={`/login?next=${encodeURIComponent(sequenceReturn)}`} state={location.state}><LogIn aria-hidden="true" />{t('sequences.signIn')}</Link></Button>
        </> : progress.isError ? <PageState compact description={t('sequences.loadFailed')} retry={() => void progress.refetch()} /> : !progressReady ? <PageState loading compact className="py-3" /> : <>
          <SequenceProgress className="mt-3" completed={done} total={items.length} label={t('sequences.progressLabel', { title: sequence.title })} />
          <p className="mt-3 text-xs text-muted-foreground">{t('sequences.selfReported')}</p>
          {done === items.length && items.length > 0
            ? <>
              <p className="mt-4 text-sm font-semibold">{t('sequences.finished')}</p>
              <ShareAchievementButton title={sequence.title} path={`/sequences/${sequence.slug}`} lessons={items.length} />
            </>
            : resumeItem && selected?.videoId !== resumeItem.videoId && <button type="button" onClick={() => select(resumeItem.videoId)}
              className="mt-4 inline-flex items-center gap-2 text-left text-sm font-semibold underline underline-offset-4">{t('sequences.continue', { title: resumeItem.title })}<ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" /></button>}
          {rows.size > 0 && <AlertDialog>
            <AlertDialogTrigger asChild>
              <button type="button" disabled={progress.reset.isPending || progress.toggle.isPending} className="mt-4 flex items-center gap-2 text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground disabled:opacity-60"><RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />{t('sequences.reset')}</button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{t('sequences.reset')}</AlertDialogTitle>
                <AlertDialogDescription>{t('sequences.resetConfirm')}</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
                <AlertDialogAction onClick={() => progress.reset.mutate(undefined, { onError: () => toast.error(t('sequences.saveFailed')) })}>{t('common.confirm')}</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>}
        </>}
      </section>}>
      {description && <p className="mt-5 max-w-prose leading-relaxed text-muted-foreground">{description}</p>}
        <div className="mt-6"><ShareButton title={sequence.title} /></div>
    </LearningDetailHeader>
    <StudySectionIndex label={t('sequences.sectionIndex')} sections={[
      { hash: '#sequence-lessons', label: t('sequences.lessonsHeading'), icon: ListVideo, count: items.length, visible: Boolean(selected) },
      { hash: '#sequence-progress', label: t('sequences.yourProgress'), icon: Gauge },
      { hash: '#sequence-guide', label: guideLabel, icon: Target, visible: hasGuide },
      { hash: '#sequence-labs', label: t('labs.sequenceTitle'), icon: FlaskConical, visible: sequenceLabKinds(resourceMetadata).length > 0 },
      { hash: '#sequence-notes', label: t('unitNavigation.notes'), icon: NotebookPen },
      { hash: '#sequence-readings', label: t('unit.resources'), icon: BookOpen, visible: Boolean(readings.data?.length) },
      { hash: '#sequence-units', label: t('sequences.units'), icon: GraduationCap, visible: sequence.units.length > 0 },
    ]} />
    </div>
    {selected ? <section aria-labelledby="sequence-lessons" className={focusMode ? "py-2" : "py-10"}>
      {focusMode && <h1 className="mb-3 text-xl font-semibold tracking-tight">{sequence.title}</h1>}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <LearningSectionHeading id="sequence-lessons">{t('sequences.lessonsHeading')}</LearningSectionHeading>
        <Button type="button" variant="outline" aria-pressed={focusMode} className="min-h-11" onClick={() => setFocusSlug(focusMode ? null : slug)}>
          {focusMode ? <Minimize2 aria-hidden="true" /> : <Maximize2 aria-hidden="true" />}{t('sequences.focusMode')}
        </Button>
      </div>
      {focusMode && !progress.signedIn && <Button asChild size="sm" variant="outline" className="mb-5">
        <Link to={`/login?next=${encodeURIComponent(sequenceReturn)}`} state={location.state}><LogIn aria-hidden="true" />{t('sequences.signIn')}</Link>
      </Button>}
      {focusMode && progress.signedIn && progressReady && !progress.isError && <SequenceProgress className="mb-5" completed={done} total={items.length} label={t('sequences.progressLabel', { title: sequence.title })} />}
      <div className={cn("grid min-w-0 gap-6", !focusMode && "lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]")}>
        <div className="min-w-0">
          <div>
            {selected.youtubeId && (progressReady || progress.isError || keepPlaying)
              ? selected.slug
                ? <StudyVideo key={selected.videoId} resource={{ id: selected.videoId, slug: selected.slug, title: selected.title, type: 'video' }}
                  videoId={selected.youtubeId} info={infoOf(selected)} start={resumeAt} signInReturn={sequenceReturn}
                  autoPlay={keepPlaying} onPlay={() => startPlayback(selected.videoId)} onTime={seconds => trackTime(selected.videoId, seconds)}
                  onPreviousLesson={previous ? () => selectWithKeyboard(previous) : undefined} onNextLesson={following ? () => selectWithKeyboard(following) : undefined} focusOnMount={focusedLesson === selected.videoId} />
                : <YouTubePlayer key={selected.videoId} videoId={selected.youtubeId} title={selected.title} thumbnail={selected.thumbnail}
                  start={resumeAt} autoPlay={keepPlaying} onPlay={() => startPlayback(selected.videoId)} onTime={seconds => trackTime(selected.videoId, seconds)}
                  onPreviousLesson={previous ? () => selectWithKeyboard(previous) : undefined} onNextLesson={following ? () => selectWithKeyboard(following) : undefined} focusOnMount={focusedLesson === selected.videoId} />
              : <div className="border border-foreground"><VideoThumbnail info={infoOf(selected)} /></div>}
          </div>
          <p role="status" className="mt-4 font-mono text-xs tabular-nums text-muted-foreground">{t('sequences.position', { current: selectedIndex + 1, total: items.length })}</p>
          <h3 className="mt-1 text-xl font-semibold leading-snug">{selected.title}</h3>
          <p className="mt-1 flex flex-wrap gap-x-3 text-sm text-muted-foreground">
            {selected.channel && <span>{selected.channel}</span>}
            {selected.durationSeconds != null && <span>{t('sequences.lessonDuration', { time: formatDuration(selected.durationSeconds) })}</span>}
            {resumeAt != null && <span>{t('sequences.resumeAt', { time: formatDuration(resumeAt) })}</span>}
          </p>
          {items.length > 1 && <div className="mt-4">
            <PlaybackNavigation kind="sequences"
              previous={previous ? () => select(previous.videoId) : undefined}
              next={following ? () => select(following.videoId) : undefined} />
          </div>}
          <div className="mt-5 flex flex-wrap items-center gap-3">
            {progress.signedIn && progressReady && !progress.isError && (() => {
              const complete = !!selectedRow?.completedAt;
              const busy = progress.toggle.isPending || progress.reset.isPending;
              return <>
                {(!complete || advancingVideo === selected.videoId) && following && <Button type="button" disabled={busy} aria-busy={advancingVideo === selected.videoId || undefined} onClick={completeAndContinue}>
                  <Check aria-hidden="true" />{t('sequences.completeAndContinue')}<ArrowRight aria-hidden="true" />
                </Button>}
                <Button type="button" variant={complete || following ? 'outline' : 'default'} aria-pressed={complete} disabled={busy} onClick={() => toggle(selected)}>
                  <Check aria-hidden="true" />{t(complete ? 'sequences.completed' : 'sequences.markComplete')}
                </Button>
              </>;
            })()}
            {!following && activeUnit && <Button asChild variant="outline"><Link to={unitPath(activeUnit.courseSlug, activeUnit.unitSlug) + '#unit-study-path'}>{activeUnit.unitTitle}<ArrowRight aria-hidden="true" /></Link></Button>}
          </div>
          <p className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold">
            {selected.slug && <Link to={`/resources/${encodeURIComponent(selected.slug)}`}
              state={{ sequenceReturn, catalogReturn: catalogReturnPath(location.state, '/sequences') }}
              className="inline-flex items-center gap-2 underline underline-offset-4">{t('unit.openVideoPage')}<ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>}
            {selected.youtubeUrl && !(selected.youtubeId && (progressReady || progress.isError || keepPlaying)) && <a href={selected.youtubeUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 underline underline-offset-4">{t('video.watchOnYoutube')}<ArrowUpRight className="h-4 w-4" aria-hidden="true" /></a>}
          </p>
          {!focusMode && selected.youtubeId && sequence.slug.startsWith('facodi-playlist-ifes-') &&
            <div className="mt-7"><CreatorVideoReflection youtubeId={selected.youtubeId} /></div>}
        </div>
        <div className={cn('flex min-w-0 flex-col gap-3', !focusMode && 'lg:sticky lg:top-28 lg:max-h-[calc(100dvh-8rem)] lg:self-start')}>
          <div className="space-y-1 border border-input bg-card p-3 text-xs">
            {studyTime.knownLessons > 0
              ? <p>{t(studyTime.knownLessons === items.length ? 'sequences.totalStudyTime' : 'sequences.knownStudyTime', { time: formatDuration(studyTime.totalSeconds) })}</p>
              : <p>{t('sequences.studyTimeUnavailable')}</p>}
            {studyTime.knownLessons < items.length && <p className="text-muted-foreground">{t('sequences.durationCoverage', { known: studyTime.knownLessons, total: items.length })}</p>}
            {canFilterProgress && studyTime.remainingLessons > 0 && <>
              {studyTime.remainingLessons > studyTime.unknownRemaining && <p className="font-medium">{t(studyTime.unknownRemaining ? 'sequences.knownRemainingTime' : 'sequences.remainingStudyTime', { time: formatDuration(studyTime.remainingSeconds) })}</p>}
              {studyTime.unknownRemaining > 0 && <p className="text-muted-foreground">{t('sequences.remainingUnknown', { count: studyTime.unknownRemaining })}</p>}
            </>}
            {canFilterProgress && studyTime.remainingLessons === 0 && <p className="font-medium">{t('sequences.finished')}</p>}
          </div>
          {items.length > 1 && <div className="space-y-2">
            <label htmlFor="sequence-lesson-search" className="text-sm font-semibold">{t('sequences.lessonSearch')}</label>
            <Input id="sequence-lesson-search" type="search" value={lessonSearch} onChange={event => setLessonFilter(event.target.value, lessonFilter)} placeholder={t('sequences.lessonSearchPlaceholder')} />
            {canFilterProgress && <div className="flex flex-wrap gap-1" role="group" aria-label={t('sequences.lessonFilterLabel')}>
              {(['all', 'remaining', 'completed'] as const).map(filter => <Button key={filter} type="button" size="sm" variant={lessonFilter === filter ? 'default' : 'outline'} aria-pressed={lessonFilter === filter}
                className="min-h-11" onClick={() => setLessonFilter(lessonSearch, filter)}>{t('sequences.lessonFilter.' + filter)}</Button>)}
            </div>}
            <p role="status" className="text-xs text-muted-foreground">{t('sequences.lessonResults', { visible: visibleLessons.length, total: items.length })}</p>
          </div>}
          {!visibleLessons.length && <div className="border border-dashed border-input p-4 text-sm">
            <p>{t('sequences.lessonNoMatches')}</p>
            <Button type="button" variant="outline" size="sm" className="mt-2" onClick={() => setLessonFilter('', 'all')}>{t('sequences.lessonClear')}</Button>
          </div>}
          <ol aria-label={t('sequences.lessonsHeading')} className="min-h-0 max-h-[36rem] divide-y divide-input overflow-y-auto border-y border-input">
          {visibleLessons.map(({ item, index: position }) => {
            const active = item.videoId === selected.videoId;
            const row = rows.get(item.videoId);
            const complete = !!row?.completedAt;
            return <li key={item.videoId} ref={active ? revealActiveLesson : undefined} className={cn('flex items-stretch', active ? 'bg-primary text-primary-foreground' : 'hover:bg-muted')}>
              <button type="button" aria-current={active ? 'true' : undefined} onClick={() => {
                  select(item.videoId);
                  if (!active && (focusMode || window.matchMedia('(max-width: 1023px)').matches)) {
                    const heading = document.getElementById('sequence-lessons');
                    heading?.focus({ preventScroll: true });
                    heading?.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
                  }
                }}
                className="flex min-w-0 flex-1 gap-3 px-3 py-3 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
                <span className="w-6 shrink-0 pt-0.5 font-mono text-xs tabular-nums">{String(position + 1).padStart(2, '0')}</span>
                <span className="w-16 shrink-0 sm:w-24"><VideoThumbnail info={infoOf(item)} /></span>
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 break-words font-medium leading-snug">{item.title}</span>
                  {item.channel && <span className={cn('mt-1 block truncate text-xs', active ? 'text-primary-foreground' : 'text-muted-foreground')}>{item.channel}</span>}
                  {notebook.ready && item.slug && (noteCounts.get(item.videoId) ?? 0) > 0 && <span className={cn('mt-1 block text-xs', active ? 'text-primary-foreground' : 'text-muted-foreground')}>{t('studyNotesReview.lessonNoteCount', { count: noteCounts.get(item.videoId) })}</span>}
                  {complete ? <span className="sr-only">{t('sequences.completed')}</span> : row && <span className={cn('mt-1 block text-xs', active ? 'text-primary-foreground' : 'text-muted-foreground')}>{t('sequences.started')}</span>}
                </span>
              </button>
              {progress.signedIn && progressReady && !progress.isError && <button type="button" aria-pressed={complete} disabled={progress.toggle.isPending || progress.reset.isPending} onClick={() => toggle(item)}
                aria-label={t(complete ? 'sequences.unmarkItem' : 'sequences.markItem', { title: item.title })}
                className="grid w-12 shrink-0 place-items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
                <span className={cn('grid h-6 w-6 place-items-center border transition-colors', complete ? 'border-foreground bg-brand-mint text-ink' : active ? 'border-primary-foreground' : 'border-foreground bg-background')}>
                  {complete && <Check className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />}
                </span>
              </button>}
            </li>;
          })}
          </ol>
        </div>
      </div>
      {!focusMode && selected.activity && <section className="mt-6 border border-foreground border-t-4 border-t-brand-cyan bg-card p-5 sm:p-6" aria-labelledby="sequence-mission-heading">
            <p className="font-mono text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t('studyMissions.eyebrow')}</p>
            <h4 id="sequence-mission-heading" className="mt-2 text-lg font-semibold">{t('studyMissions.title')}</h4>
            <p className="mt-2 text-sm leading-relaxed">{selected.activity}</p>
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{t('studyMissions.notice')}</p>
            <Button asChild layout="contextual" variant="link" xstyle={actionStyles.afterContent}><SectionLink hash="#sequence-notes">
              {t('studyMissions.notebook')}<ArrowRight className="h-4 w-4" aria-hidden="true" />
            </SectionLink></Button>
          </section>}
    </section> : <PageState level="h2" title={t('sequences.noLessons')} description={t('sequences.noLessonsText')} />}

    <div className={cn(focusMode && selected && 'hidden')}>
    {hasGuide && <section id="sequence-guide" tabIndex={-1} aria-label={guideLabel} className="grid scroll-mt-28 gap-6 border-t border-input py-6 sm:grid-cols-2">
      {goals.length > 0 && <div className="min-w-0">
        <h2 className="mb-3 text-sm font-semibold">{t('resource.objectives')}</h2>
        <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted-foreground">
          {goals.map((goal, index) => <li key={index}>{goal}</li>)}
        </ul>
      </div>}
      {topics.length > 0 && <div className="min-w-0">
        <h2 className="mb-3 text-sm font-semibold">{t('objectTypes.topic')}</h2>
        <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed text-muted-foreground">
          {topics.map((topic, index) => <li key={index}>{topic}</li>)}
        </ol>
      </div>}
      {(activity || criteria) && <div className="min-w-0 space-y-4 sm:col-span-2">
        {activity && <div>
          <h2 className="mb-2 text-sm font-semibold">{t('studyModules.activity')}</h2>
          <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{activity}</p>
        </div>}
        {criteria && <div>
          <h2 className="mb-2 text-sm font-semibold">{t('studyModules.selfReview')}</h2>
          <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{criteria}</p>
        </div>}
        <p className="text-xs text-muted-foreground">{t('studyMissions.notice')}</p>
      </div>}
    </section>}
    <VisualSchematic value={resourceMetadata && typeof resourceMetadata === 'object' && !Array.isArray(resourceMetadata) ? resourceMetadata.visual_schematic_v1 : null} />
    <ConceptDiagram value={diagram} />
    <ScientificPlot key={`plot-${sequence.id}`} value={resourceMetadata && typeof resourceMetadata === 'object' && !Array.isArray(resourceMetadata) ? resourceMetadata.scientific_plot_v1 : null} />
    {!!sequenceLabKinds(resourceMetadata).length && <div id="sequence-labs" tabIndex={-1} className="scroll-mt-28"><SequenceLabs key={sequence.id} metadata={resourceMetadata} userId={labUserId} /></div>}
    {!activeUnit && <LearningContext focus="sequence" />}

    {sequence.companionGuide !== null && <div className="pt-8"><SequenceCompanionGuide guide={sequence.companionGuide} /></div>}

    <div id="sequence-notes" tabIndex={-1} className="mt-4 scroll-mt-28"><StudyNotesReview kind="sequence" resources={noteResources} /></div>

    {!!readings.data?.length && <section aria-labelledby="sequence-readings" className="mt-10 border-t border-foreground pt-8">
      <LearningSectionHeading id="sequence-readings">{t('unit.resources')}</LearningSectionHeading>
      <ul className="mt-4 divide-y divide-input border-y border-input">
        {readings.data.map(reading => {
          const externalUrl = safeExternalUrl(reading.sourceUrl);
          return <li key={reading.id} className="flex flex-wrap items-start justify-between gap-3 py-4">
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{reading.title}</p>
              {reading.description && <p className="mt-1 line-clamp-3 max-w-prose text-sm text-muted-foreground">{reading.description}</p>}
            </div>
            {externalUrl
              ? <a href={externalUrl} target="_blank" rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold underline underline-offset-4">
                  {t('resources.open')}<ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </a>
              : <Link to={`/resources/${encodeURIComponent(reading.slug)}`}
                  className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold underline underline-offset-4">
                  {t('resources.open')}<ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>}
          </li>;
        })}
      </ul>
    </section>}

    {!!sequence.units.length && <section aria-labelledby="sequence-units" className="mt-10 border-t border-foreground pt-8">
      <LearningSectionHeading id="sequence-units">{t('sequences.units')}</LearningSectionHeading>
      <ul className="mt-4 divide-y divide-input border-y border-input">
        {sequence.units.map(unit => <li key={`${unit.courseSlug}/${unit.unitSlug}`}>
          <Link to={unitPath(unit.courseSlug, unit.unitSlug)} className="group flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-4 hover:bg-muted sm:px-3">
            <span className="min-w-0 break-words font-medium decoration-2 underline-offset-4 group-hover:underline">{unit.unitTitle}</span>
            <span className="min-w-0 break-words font-mono text-xs tabular-nums text-muted-foreground">{unit.courseCode} · {unit.unitCode}</span>
          </Link>
        </li>)}
      </ul>
    </section>}
    <p className="mt-8 max-w-prose text-xs text-muted-foreground">{t('sequences.notice')}</p>
    </div>
  </article>;
}
