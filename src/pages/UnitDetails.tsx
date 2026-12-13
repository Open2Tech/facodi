import { BarbarizadorLink } from '@/components/barbarizador/BarbarizadorLink';
import { curricularProgressEnabled } from '@/entities/course/curricularProgress';
import { UnitCurricularProgress } from '@/components/course/UnitCurricularProgress';
import { Button } from '@/components/ui/button';
import { LearningFacts } from '@/components/layout/LearningFacts';
import { LearningDetailHeader, LearningSectionHeading } from '@/components/layout/LearningDetailHeader';
import { UnitProgressOverview } from '@/components/course/UnitProgressOverview';
import { readOfficialFuc } from '@/entities/course/officialFuc';
import { UnitMaterialCard, UnitSection } from '@/components/course/UnitSection';
import { UnitClassroom } from '@/components/course/UnitClassroom';
import { UnitStudyNavigation } from '@/components/course/UnitStudyNavigation';
import { UnitLabs } from '@/components/course/UnitLabs';
import { unitLabGroups } from '@/entities/sequence/labCatalog';
import { SequenceLink } from '@/components/sequence/SequenceLink';
import { CurricularUnitLink } from '@/components/course/CurricularUnitLink';
import { readUnitProgression, resolveUnitNeighbors } from '@/entities/course/unitProgression';
import { readCoursePresentation } from '@/entities/course/coursePresentation';
import { lazy, Suspense, useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, Award, BookOpen, Building2, Calendar, CalendarRange, ChevronRight, Clock, Hash, Languages, PlayCircle, type LucideIcon } from 'lucide-react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageSeo, NoIndex } from '@/components/layout/PageSeo';
import { unitMeta } from '@/shared/seo/seo';
import { useUnit, useUnitVideos } from '@/features/courses/queries/useCourses';
import { parseStudyPath } from '@/entities/course/studyPath';
import { parseComposedStudyPath, resolveClassroomPath } from '@/entities/course/composedStudyPath';
import { UnitComposedStudyPath } from '@/components/course/UnitComposedStudyPath';
import { UnitVideoLibraryFrame } from '@/components/course/UnitVideoLibraryFrame';
import { UnitStudyPath } from '@/components/course/UnitStudyPath';
import { StudyNotesAction } from '@/components/notes/StudyNotesAction';
import { StudyNotesReview } from '@/components/notes/StudyNotesReview';
import type { StudyNoteContextResource } from '@/entities/notes/studyNoteContext';
import { resolveUnitReviewPath } from '@/entities/course/outcomePractice';
import { UnitOutcomeItem } from '@/components/course/UnitOutcomeItem';
import { useUnitOutcomes } from '@/features/courses/queries/useUnitOutcomes';
import { groupReadingsByPriority } from '@/entities/course/readingPriority';
import { useUnitLinkedCatalogAssets } from '@/features/courses/queries/useLinkedCatalogAssets';
import { useUnitSequences } from '@/features/sequences/useSequences';
import { SuggestResourceCallout } from '@/components/suggestion/SuggestResourceCallout';
import { SafeHtml } from '@/components/course/SafeHtml';
import { PageState } from '@/components/layout/PageState';
import { SectionLink } from '@/components/layout/SectionLink';
import { ShareButton } from '@/components/share/ShareButton';
import { VideoThumbnail } from '@/components/resource/VideoCard';
import { Skeleton } from '@/components/ui/skeleton';
import { moduleInUnitPath, sequenceInUnitPath, unitPath } from '@/entities/course/course.paths';
import { formatDuration, videoInfo } from '@/entities/course/video';
import { ExamRevision } from '@/components/course/ExamRevision';
import { OfficialFucStudyGuide } from '@/components/course/OfficialFucStudyGuide';
import { cn } from '@/lib/utils';
import { TypeBadge } from '@/components/catalog/TypeBadge';
import { brazilianCredits, ufesElectiveGroup, unitHours } from '@/entities/course/brazilianCurriculum';
import { ectsVerificationPending } from '@/entities/course/ualgCurriculum';
import { catalogReturnLinkState, catalogReturnPath } from '@/shared/lib/navigation';
import { useContextSearchParams } from '@/shared/hooks/useContextSearchParams';
import * as stylex from '@stylexjs/stylex';
import { spacing } from '@/shared/design/constants.stylex';

const actionStyles = stylex.create({
  afterSummary: { marginTop: spacing.sm },
});

const StudyVideo = lazy(() => import('@/components/resource/StudyVideo').then(module => ({ default: module.StudyVideo })));

const FACT_ICONS: Record<string, LucideIcon> = {
  code: Hash, ects: Award, hours: Clock, brazilianCredits: Award, electiveGroup: CalendarRange, yearLabel: Calendar, semesterLabel: CalendarRange, language: Languages, institution: Building2,
};

export default function UnitDetails() {
  const { slug = '', unit: unitSlug = '' } = useParams();
  const { t } = useTranslation();
  const query = useUnit(slug, unitSlug);
  const videos = useUnitVideos(query.data?.unit.learning_object_id);
  const outcomesQuery = useUnitOutcomes(query.data?.unit.learning_object_id);
  const { playlistsQuery, modulesQuery, readingsQuery } = useUnitLinkedCatalogAssets(query.data?.unit.learning_object_id);
  const unitId = query.data?.unit.id;
  const sequences = useUnitSequences(slug, unitSlug);
  const unitSequences = sequences.data ?? [];
  const sequencesPending = Boolean(unitId && sequences.isPending);
  const linkedAssetsPending = Boolean(query.data?.unit.learning_object_id
    && (playlistsQuery.isPending || modulesQuery.isPending));
  const studyPath = parseStudyPath(query.data?.unit.metadata ?? null);
  // Public sequence results are sufficient to render the classroom. Supplementary
  // playlists and guides enrich it when their independent request settles.
  const hasVisibleSequences = unitSequences.some(item => item.itemCount > 0);
  const composedPending = !studyPath && (sequencesPending || (!hasVisibleSequences && linkedAssetsPending));
  const [params, setParams] = useContextSearchParams();
  const [engaged, setEngaged] = useState(false);
  const location = useLocation();
  const { hash } = location;
  const ready = Boolean(query.data);
  useEffect(() => {
    if (!hash || !ready) return;
    // Runs after the layout's scroll reset so links to #unit-resources land on the section.
    const frame = requestAnimationFrame(() => document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView());
    return () => cancelAnimationFrame(frame);
  }, [hash, ready, composedPending]);
  if (query.isPending) return <PageState loading />;
  if (query.error) return <PageState title={t('common.error')} description={query.error.message} retry={() => void query.refetch()} />;
  if (!query.data) return <><NoIndex /><PageState title={t('common.notFound')} description={t('common.notFoundDescription')} /></>;
  const { course, unit, outline } = query.data;
  const school = course.code === 'FACODI-ESCOLA-PT' || course.code === 'FACODI-ESCOLA-BR';
  const hasLearningObject = Boolean(unit.learning_object_id);
  const hasDescription = Boolean(unit.description_html?.trim());
  const presentation = readCoursePresentation(course.metadata);
  const officialFuc = unit.code ? readOfficialFuc(unit.metadata, unit.code) : null;
  const composedCandidate = !studyPath ? parseComposedStudyPath(unit.metadata) : null;
  const composedPath = !studyPath && !composedPending
    ? resolveClassroomPath(composedCandidate, unitSequences, playlistsQuery.data ?? [], modulesQuery.data ?? [])
    : null;
  const hasPath = Boolean(studyPath || composedPath || composedPending);
  const labs = unitLabGroups(unitSequences, playlistsQuery.data ?? []);
  const knownSequences = new Set(unitSequences.filter(item => item.itemCount > 0).map(item => item.slug));
  const firstSequence = unitSequences.find(item => item.itemCount > 0);
  const openVideoLibrary = hash === '#unit-resources' || Boolean(params.get('v'));
  const externalPlaylists = (playlistsQuery.data ?? []).filter(item => !knownSequences.has(item.slug));
  const extraModules = (modulesQuery.data ?? []).filter(item => !composedPath?.guideModuleSlugs.includes(item.slug) && item.slug !== studyPath?.guideModuleSlug);
  const progression = readUnitProgression(unit.learning_objects);
  const reviewHref = progression && modulesQuery.isSuccess && outcomesQuery.isSuccess
    ? resolveUnitReviewPath(outcomesQuery.data ?? [], modulesQuery.data ?? [], course.slug, unit.slug, knownSequences)
    : undefined;
  const { previous, next } = resolveUnitNeighbors(outline, unit.id, progression);
  const flexibleProgression = progression?.pathType === 'flexible_specialization';
  // Unscheduled electives are alternatives, not all peers in one academic term.
  const siblings = unit.year == null || unit.semester == null ? [] : outline.filter(item => item.id !== unit.id && item.year === unit.year && item.semester === unit.semester);
  const videoList = videos.data ?? [];
  const selected = videoList.find(video => video.id === params.get('v')) ?? videoList[0];
  const selectedInfo = selected ? videoInfo(selected.metadata, selected.source_url) : null;
  const noteResources: StudyNoteContextResource[] = [
    ...(unit.learning_object_id ? [{ id: unit.learning_object_id, title: unit.title,
      path: unitPath(course.slug, unit.slug), scope: 'unit' as const }] : []),
    ...videoList.filter(video => video.slug).map(video => ({
      id: video.id, title: video.title, path: `/resources/${encodeURIComponent(video.slug)}`,
      scope: 'open' as const, timed: true,
    })),
    ...(modulesQuery.data ?? []).map(module => ({
      id: module.id, title: module.title, path: `/modules/${encodeURIComponent(module.slug)}`,
      scope: 'module' as const,
    })),
    ...(readingsQuery.data ?? []).map(reading => ({
      id: reading.id, title: reading.title, path: `/resources/${encodeURIComponent(reading.slug)}`,
      scope: 'open' as const,
    })),
    ...(playlistsQuery.data ?? []).map(playlist => ({
      id: playlist.id, title: playlist.title, path: knownSequences.has(playlist.slug) ? sequenceInUnitPath(playlist.slug, course.slug, unit.slug) : `/resources/${encodeURIComponent(playlist.slug)}`,
      scope: 'open' as const,
    })),
  ];
  const facts = [
    ['code', unit.code],
    ['ects', ectsVerificationPending(unit.metadata) ? t('ualgCurriculum.ectsPending') : unit.ects != null ? `${unit.ects} ECTS` : null],
    ['hours', unit.ects == null && unitHours(unit.metadata) != null ? `${unitHours(unit.metadata)} h` : null],
    ['brazilianCredits', presentation.unitLabels === 'electives' && brazilianCredits(unit.metadata) != null ? String(brazilianCredits(unit.metadata)) : null],
    ['electiveGroup', presentation.unitLabels === 'electives' && ufesElectiveGroup(unit.metadata) ? t(`course.electiveGroups.${ufesElectiveGroup(unit.metadata)}`) : null],
    ['yearLabel', unit.year != null ? String(unit.year) : null],
    ['semesterLabel', unit.semester != null ? String(unit.semester) : null],
    ['language', unit.language?.toUpperCase()],
    ['institution', course.institution],
  ].filter((fact): fact is [string, string] => Boolean(fact[1]));
  return <article>
    <PageSeo {...unitMeta(unit, course, { courses: t('nav.courses') })} />
    <nav aria-label={t('unit.breadcrumb')} className="mb-8 text-sm">
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-muted-foreground [&>li]:min-w-0 [&>li]:max-w-full [&>li]:[overflow-wrap:anywhere]">
        <li><Link className="underline underline-offset-4 hover:text-foreground" to={catalogReturnPath(location.state, `/units?course=${encodeURIComponent(course.slug)}`)} state={catalogReturnLinkState(location.state, `/units?course=${encodeURIComponent(course.slug)}`)}>{t('nav.units')}</Link></li>
        <li aria-hidden="true"><ChevronRight className="h-3.5 w-3.5" /></li>
        <li><Link className="underline underline-offset-4 hover:text-foreground" to={`/courses/${course.slug}`} state={location.state}>{course.code || course.title}</Link></li>
        <li aria-hidden="true"><ChevronRight className="h-3.5 w-3.5" /></li>
        <li aria-current="page" className="text-foreground">{unit.title}</li>
      </ol>
    </nav>
    <LearningDetailHeader kind="unit" title={unit.title} beforeTitle={<><p className="mb-5 flex flex-wrap items-center gap-2">
        <TypeBadge type="curricular_unit" label={presentation.unitLabels === 'editorial_steps' ? t('unit.editorialStudyStep') : t('objectTypes.curricular_unit')} className="border border-foreground" />
        {(hasPath || !!videoList.length) && <SectionLink hash={hasPath ? "#unit-study-path" : "#unit-resources"} className="inline-flex items-center gap-1.5 border border-foreground bg-card px-2.5 py-1 font-mono text-xs uppercase transition-colors hover:bg-brand-pink hover:text-brand-ink">
          <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />{hasPath ? t('sequences.forUnit') : t('unit.videoChip', { count: videoList.length })}
        </SectionLink>}
      </p></>}>
      <p className="mt-5 text-lg">
        <Link to={`/courses/${course.slug}`} state={location.state} className="font-semibold underline decoration-2 underline-offset-4">{course.title}</Link>
      </p>
      {unit.summary && <p className="mt-4 max-w-prose text-lg leading-relaxed text-muted-foreground">{unit.summary}</p>}
      {progression && <p className="mt-3 text-sm text-muted-foreground">
        <span className="font-medium text-foreground">{t('unit.progression.studyTarget')}: {progression.studyTarget}</span>
        <span className="block mt-1">{t(flexibleProgression ? 'unit.progression.flexibleNotice' : 'unit.progression.recommendedNotice')}</span>
      </p>}
      <div className="mt-6 flex flex-wrap items-center gap-x-7 gap-y-3">
        <ShareButton title={unit.title} />
        {unit.slug && <BarbarizadorLink course={course.slug} unit={unit.slug} />}
        {unit.learning_object_id && <StudyNotesAction scope="unit" resource={{ id: unit.learning_object_id, slug: unit.slug, title: unit.title, type: 'curricular_unit', href: unitPath(course.slug, unit.slug) }} />}
        <Button asChild layout="contextual"><SectionLink hash={hasPath ? '#unit-study-path' : '#unit-resources'}>
          <BookOpen className="h-4 w-4" aria-hidden="true" />
          {t(hasPath ? 'sequences.forUnit' : 'unit.resources')}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </SectionLink></Button>
      </div>
    </LearningDetailHeader>
    <UnitStudyNavigation
      hasPath={Boolean(studyPath || composedPath)}
      sequenceCount={studyPath || sequencesPending ? undefined : knownSequences.size}
      labCount={labs.length}
      videoCount={videoList.length}
      moduleCount={extraModules.length}
      readingCount={readingsQuery.data?.length ?? 0}
      playlistCount={externalPlaylists.length}
      hasOfficialFuc={Boolean(officialFuc)}
      hasDescription={hasDescription}
      outcomeCount={outcomesQuery.data?.length ?? 0}
      hasNotes={noteResources.length > 0}
    />
    {(studyPath || composedPath) && sequences.isSuccess && knownSequences.size > 0 && <UnitProgressOverview sequences={unitSequences} reviewHref={reviewHref} />}
    {curricularProgressEnabled(unit.metadata) && modulesQuery.isSuccess && !!modulesQuery.data?.length &&
      <UnitCurricularProgress courseSlug={course.slug} unitSlug={unit.slug} modules={modulesQuery.data} />}
    <div className="grid gap-12 py-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0 space-y-10">
        {composedPending && <UnitClassroom title={t('composedPath.title')} busy>
          <p role="status" className="mt-3 text-sm text-muted-foreground">{t('common.loading')}</p>
          <div className="mt-5"><Skeleton shape="summary" /></div>
        </UnitClassroom>}
        {sequences.isError && <PageState compact description={t('common.error')} retry={() => void sequences.refetch()} />}
        {composedPath && <UnitComposedStudyPath config={composedPath} sequences={unitSequences} modules={modulesQuery.data ?? []}
          courseSlug={course.slug} unitSlug={unit.slug} authored={Boolean(composedCandidate)} />}
        {studyPath && <UnitStudyPath config={studyPath}
          sequences={unitSequences} videos={videoList} courseSlug={course.slug} unitSlug={unit.slug} />}
        <UnitLabs groups={labs} courseSlug={course.slug} unitSlug={unit.slug} />
        {(openVideoLibrary || !!videoList.length || !!videos.error || (!composedPending && (!hasPath || videos.isLoading))) && <UnitVideoLibraryFrame collapsed={hasPath} count={videoList.length} forceOpen={openVideoLibrary}><section aria-labelledby="unit-resources">
          <LearningSectionHeading id="unit-resources">{t('unit.resources')}</LearningSectionHeading>
          {videos.isLoading ? <ul aria-hidden="true" className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map(key => <li key={key}><Skeleton shape="video" /></li>)}</ul>
            : videos.error ? <PageState compact description={videos.error.message} retry={() => void videos.refetch()} />
            : selected && selectedInfo ? <>
              <p className="mt-2 text-sm text-muted-foreground">{t('unit.videoCount', { count: videoList.length })}</p>
              <p className="mt-1 max-w-prose text-sm text-muted-foreground">{t('unitVideos.note')}</p>
              <div className="mt-6 grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
                <div className="min-w-0">
                  <div>
                    {selectedInfo.youtubeId
                      ? <Suspense fallback={<Skeleton shape="video" />}>
                        <StudyVideo key={selected.id} resource={{ id: selected.id, slug: selected.slug, title: selected.title, type: 'video' }}
                          videoId={selectedInfo.youtubeId} info={selectedInfo} autoPlay={engaged} onPlay={() => setEngaged(true)} />
                      </Suspense>
                      : <div className="border border-foreground"><VideoThumbnail info={selectedInfo} /></div>}
                  </div>
                  <h3 className="mt-4 text-lg font-semibold leading-snug"><Link to={`/resources/${selected.slug}`} className="decoration-2 underline-offset-4 hover:underline">{selected.title}</Link></h3>
                  <p className="mt-1 flex flex-wrap gap-x-3 text-sm text-muted-foreground">
                    {selectedInfo.channel && <span>{selectedInfo.channel}</span>}
                    {selectedInfo.durationSeconds && <span className="font-mono tabular-nums">{formatDuration(selectedInfo.durationSeconds)}</span>}
                  </p>
                  <p className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold">
                    <Link to={`/resources/${selected.slug}`} className="inline-flex items-center gap-2 underline underline-offset-4">{t('unit.openVideoPage')}<ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
                    {selected.source_url && <a href={selected.source_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 underline underline-offset-4">{t('unitVideos.openSource')}<ArrowUpRight className="h-4 w-4" aria-hidden="true" /></a>}
                  </p>
                </div>
                <ol aria-label={t('unitVideos.playlist')} className="max-h-[32rem] divide-y divide-input overflow-y-auto border-y border-input">
                  {videoList.map((video, position) => {
                    const info = videoInfo(video.metadata, video.source_url);
                    const active = video.id === selected.id;
                    return <li key={video.id}>
                      <button type="button" aria-pressed={active} onClick={() => setParams(next => {
                        if (next.get('v') !== video.id) next.delete('t');
                        next.set('v', video.id);
                        return next;
                      })}
                        className={cn('flex w-full gap-3 px-3 py-3 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring', active ? 'bg-primary text-primary-foreground' : 'hover:bg-muted')}>
                        <span className="w-6 shrink-0 pt-0.5 font-mono text-xs tabular-nums">{String(position + 1).padStart(2, '0')}</span>
                        <span className="w-24 shrink-0"><VideoThumbnail info={info} sizes="96px" /></span>
                        <span className="min-w-0 flex-1">
                          <span className="line-clamp-2 font-medium leading-snug">{video.title}</span>
                          {info.channel && <span className={cn('mt-1 block truncate text-xs', active ? 'text-primary-foreground' : 'text-muted-foreground')}>{info.channel}</span>}
                        </span>
                      </button>
                    </li>;
                  })}
                </ol>
              </div>
            </>
            : <div className="mt-4 border border-input bg-muted/40 p-6">
              {firstSequence
                ? <>
                  <p className="font-semibold">{t('sequences.forUnit')}</p>
                  <Button asChild layout="contextual" variant="link" xstyle={actionStyles.afterSummary}><SequenceLink sequenceSlug={firstSequence.slug} to={sequenceInUnitPath(firstSequence.slug, course.slug, unit.slug)}>
                    {firstSequence.title}<ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </SequenceLink></Button>
                </>
                : externalPlaylists.length
                  ? <>
                    <p className="font-semibold">{t('unitPlaylists.title')}</p>
                    <Button asChild layout="contextual" variant="link" xstyle={actionStyles.afterSummary}><Link to={`/resources/${encodeURIComponent(externalPlaylists[0].slug)}`}>
                      {externalPlaylists[0].title}<ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </Link></Button>
                  </>
                  : readingsQuery.data?.length
                    ? <Button asChild layout="contextual" variant="link"><SectionLink hash="#unit-readings">
                      {t('unitReadings.title')}<ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </SectionLink></Button>
                    : modulesQuery.data?.length
                      ? <Button asChild layout="contextual" variant="link"><SectionLink hash="#unit-modules">
                        {t('studyModules.forUnit')}<ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </SectionLink></Button>
                      : linkedAssetsPending || sequencesPending || readingsQuery.isLoading
                        ? <p role="status" className="text-sm text-muted-foreground">{t('common.loading')}</p>
                        : <>
                          <p className="font-semibold">{t('unitVideos.empty')}</p>
                          <p className="mt-2 max-w-prose text-sm text-muted-foreground">{t('unit.noResourcesText')}</p>
                        </>
              }
            </div>}
        </section></UnitVideoLibraryFrame>}
        <ExamRevision institution={course.institution} semester={unit.semester} lessons={videoList.length}
          href={hasPath ? '#unit-study-path' : '#unit-resources'} />
        {officialFuc && <OfficialFucStudyGuide metadata={unit.metadata} courseSlug={course.slug} unitSlug={unit.slug} unitCode={unit.code} />}
        {hasDescription && <UnitSection id="unit-description" title={t('unitNavigation.description')}>
          <div className="mt-4"><SafeHtml html={unit.description_html} /></div>
        </UnitSection>}
        {((hasLearningObject && modulesQuery.isPending) || modulesQuery.error || !!extraModules.length) && <UnitSection id="unit-modules" title={t('studyModules.forUnit')} description={t('studyModules.forUnitText')}>
          {(hasLearningObject && modulesQuery.isPending)
            ? <PageState loading compact className="py-4" />
            : modulesQuery.error
              ? <PageState compact description={modulesQuery.error.message} retry={() => void modulesQuery.refetch()} />
              : !!extraModules.length && <ul className="mt-5 grid gap-3 sm:grid-cols-2">
                {extraModules.map(module => <UnitMaterialCard key={module.id} kind="module"
                  to={moduleInUnitPath(module.slug, course.slug, unit.slug)} title={module.title} description={module.description}
                  action={t('studyModules.open')} />)}
              </ul>}
        </UnitSection>}
        {((hasLearningObject && readingsQuery.isPending) || readingsQuery.error || !!readingsQuery.data?.length) && <UnitSection id="unit-readings" title={t('unitReadings.title')}>
          {(hasLearningObject && readingsQuery.isPending)
            ? <PageState loading compact className="py-4" />
            : readingsQuery.error
              ? <PageState compact description={readingsQuery.error.message} retry={() => void readingsQuery.refetch()} />
              : !!readingsQuery.data?.length && groupReadingsByPriority(readingsQuery.data).map(group => <div key={group.priority ?? 'legacy'} className="mt-5">
                  {group.priority && <h3 className="mb-3 text-base font-semibold">{t(`unitReadings.priority.${group.priority}`)}</h3>}
                  <ul className="grid gap-3 sm:grid-cols-2">
                    {group.items.map(reading => <UnitMaterialCard key={reading.id} kind="reading"
                      to={`/resources/${encodeURIComponent(reading.slug)}`} title={reading.title} description={reading.description} metadata={reading.metadata}
                      action={t('unitReadings.openSource')} />)}
                  </ul>
                </div>)}
        </UnitSection>}
        {((hasLearningObject && playlistsQuery.isPending) || playlistsQuery.error || !!externalPlaylists.length) && <UnitSection id="unit-playlists" title={t('unitPlaylists.title')}>
          {(hasLearningObject && playlistsQuery.isPending)
            ? <PageState loading compact className="py-4" />
            : playlistsQuery.error
              ? <PageState compact description={playlistsQuery.error.message} retry={() => void playlistsQuery.refetch()} />
              : !!externalPlaylists.length && <ul className="mt-5 grid gap-3 sm:grid-cols-2">
                  {externalPlaylists.map(playlist => <UnitMaterialCard key={playlist.id} kind="playlist"
                    to={playlist.metadata && typeof playlist.metadata === 'object' && !Array.isArray(playlist.metadata) && playlist.metadata.playlist_type === 'facodi_owned_editorial_sequence' ? sequenceInUnitPath(playlist.slug, course.slug, unit.slug) : `/resources/${encodeURIComponent(playlist.slug)}`} title={playlist.title} description={playlist.description}
                    action={t('unitPlaylists.openDetails')} />)}
                </ul>}
        </UnitSection>}

        <UnitSection id="unit-outcomes" title={t('unitOutcomes.title')}>
          {(hasLearningObject && outcomesQuery.isPending)
            ? <PageState loading compact className="py-4" />
            : outcomesQuery.error
              ? <PageState compact description={outcomesQuery.error.message} retry={() => void outcomesQuery.refetch()} />
              : outcomesQuery.data?.length
                ? <ol className="mt-5 space-y-3">
                  {outcomesQuery.data.map((outcome, i) => (
                    <UnitOutcomeItem key={outcome.id} outcome={outcome} index={i} school={school}
                      context={{ courseSlug: course.slug, unitSlug: unit.slug, knownSequences }} />
                  ))}
                </ol>
                : <p className="mt-5 text-sm text-muted-foreground">{t('unitOutcomes.empty')}</p>}
        </UnitSection>
        <div id="unit-notes" tabIndex={-1} className="scroll-mt-28"><StudyNotesReview kind="unit" resources={noteResources} /></div>
        <SuggestResourceCallout context="unit" unitId={unit.id} />
        {!!siblings.length && <section aria-labelledby="unit-siblings">
          <h2 id="unit-siblings" className="text-2xl font-semibold tracking-[-0.02em]">{t('unit.sameTerm', { year: unit.year, semester: unit.semester })}</h2>
          <ul className="mt-4 divide-y divide-input border-y border-input">
            {siblings.map(item => <li key={item.id}>
              <CurricularUnitLink courseSlug={course.slug} unitSlug={item.slug} state={location.state} className="flex items-baseline justify-between gap-4 py-4 hover:underline hover:underline-offset-4">
                <span className="font-medium">{item.title}</span>
                {item.ects_pending === true
                  ? <span className="shrink-0 text-xs text-muted-foreground">{t('ualgCurriculum.ectsPending')}</span>
                  : item.ects != null && <span className="shrink-0 font-mono text-sm tabular-nums text-muted-foreground">{item.ects} ECTS</span>}
              </CurricularUnitLink>
            </li>)}
          </ul>
        </section>}
      </div>
      <aside aria-labelledby="unit-facts" className="self-start border border-foreground bg-card lg:sticky lg:top-28">
        <h2 id="unit-facts" className="border-b border-foreground bg-brand-orange px-5 py-3 text-sm font-semibold text-brand-ink">{t('unit.facts')}</h2>
        <LearningFacts facts={facts.map(([key, value]) => ({ key, label: t(`course.${key}`), value, icon: FACT_ICONS[key] }))} />
        <Link to={`/units?course=${encodeURIComponent(course.slug)}`} className="flex items-center justify-between gap-2 border-t border-input px-5 py-3 text-sm font-semibold transition-colors hover:bg-primary hover:text-brand-ink">{t('unit.allInCourse')}<ArrowRight className="h-4 w-4" /></Link>
      </aside>
    </div>
    {(previous || next || flexibleProgression) && <nav aria-label={t(progression ? 'unit.progression.navigation' : 'unit.sequence')} className="grid gap-4 border-t border-foreground pt-8 sm:grid-cols-2">
      {previous ? <CurricularUnitLink courseSlug={course.slug} unitSlug={previous.slug} state={location.state} className="group flex flex-col gap-1 border border-input border-t-4 border-t-brand-orange bg-card p-5 transition-colors hover:border-foreground hover:bg-brand-orange/10">
        <span className="inline-flex items-center gap-2 text-sm text-muted-foreground"><ArrowLeft className="h-4 w-4" />{t(progression ? 'unit.progression.previous' : 'unit.previous')}</span>
        <span className="font-semibold group-hover:underline group-hover:underline-offset-4">{previous.title}</span>
      </CurricularUnitLink> : <span />}
      {next && <CurricularUnitLink courseSlug={course.slug} unitSlug={next.slug} state={location.state} className="group flex flex-col gap-1 border border-input border-t-4 border-t-brand-orange bg-card p-5 text-right transition-colors hover:border-foreground hover:bg-brand-orange/10">
        <span className="inline-flex items-center justify-end gap-2 text-sm text-muted-foreground">{t(progression ? 'unit.progression.next' : 'unit.next')}<ArrowRight className="h-4 w-4" /></span>
        <span className="font-semibold group-hover:underline group-hover:underline-offset-4">{next.title}</span>
      </CurricularUnitLink>}
      {flexibleProgression && <Link to={`/courses/${encodeURIComponent(course.slug)}`} state={location.state} className="group flex flex-col gap-1 border border-input border-t-4 border-t-brand-orange bg-card p-5 text-right transition-colors hover:border-foreground hover:bg-brand-orange/10">
        <span className="inline-flex items-center justify-end gap-2 text-sm text-muted-foreground">{t('unit.progression.flexibleLabel')}<ArrowRight className="h-4 w-4" aria-hidden="true" /></span>
        <span className="font-semibold group-hover:underline group-hover:underline-offset-4">{t('unit.progression.exploreSpecializations')}</span>
      </Link>}
    </nav>}
  </article>;
}
