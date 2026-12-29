import { BarbarizadorLink } from '@/components/barbarizador/BarbarizadorLink';
import { Button } from '@/components/ui/button';
import { LearningFacts } from '@/components/layout/LearningFacts';
import { LearningDetailHeader, LearningSectionHeading } from '@/components/layout/LearningDetailHeader';
import { SchoolPilotNotice } from '@/components/course/SchoolPilotNotice';
import { CourseSectionNavigation } from '@/components/course/CourseSectionNavigation';
import { readEditorialStudyTarget } from '@/entities/course/unitProgression';
import { CourseCurriculumRow } from '@/components/course/CourseCurriculumRow';
import { readCoursePresentation } from '@/entities/course/coursePresentation';
import { CourseEmblem } from '@/components/course/CourseEmblem';
import { useEffect } from 'react';
import { CommunicationNewsroomChallenge } from '@/components/course/CommunicationNewsroomChallenge';
import { CommunicationMediaLab } from '@/components/course/CommunicationMediaLab';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ArrowRight, ArrowUpRight, Award, BookOpen, Building2, Clock, GraduationCap, Hash, Languages, Layers, School, type LucideIcon } from 'lucide-react';
import { PageSeo, NoIndex } from '@/components/layout/PageSeo';
import { courseMeta } from '@/shared/seo/seo';
import { useCourse } from '@/features/courses/queries/useCourses';
import { useCourseCoverage } from '@/features/courses/queries/useCourseCoverage';
import { useCourseLearningAssets } from '@/features/courses/queries/useCourseLearningAssets';
import { mergeCourseMaterialCoverage } from '@/entities/course/courseMaterialCoverage';
import { useLinkedCatalogAssets } from '@/features/courses/queries/useLinkedCatalogAssets';
import { VideoMosaic } from '@/components/resource/VideoMosaic';
import { SafeHtml } from '@/components/course/SafeHtml';
import { CurriculumArchive } from '@/components/course/CurriculumArchive';
import { CourseLearningMaterials } from '@/components/course/CourseLearningMaterials';
import { StudyNotesAction } from '@/components/notes/StudyNotesAction';
import { StudyNotesReview } from '@/components/notes/StudyNotesReview';
import type { StudyNoteContextResource } from '@/entities/notes/studyNoteContext';
import { CourseUnitQuickFinder } from '@/components/course/CourseUnitQuickFinder';
import { IfesLearningJourney } from '@/components/course/IfesLearningJourney';
import { UalgCurriculum } from '@/components/course/UalgCurriculum';
import { CourseMapSummary } from '@/components/course/CourseMap';
import { useExploredUnits } from '@/features/milestones/useExploredUnits';
import { countExplored } from '@/entities/sequence/courseMap';
import { ectsVerificationPending, hasCurriculumPlacements } from '@/entities/course/ualgCurriculum';
import { PageState } from '@/components/layout/PageState';
import { SectionLink } from '@/components/layout/SectionLink';
import { ShareButton } from '@/components/share/ShareButton';
import { catalogReturnLinkState, catalogReturnPath, safeExternalUrl } from '@/shared/lib/navigation';
import { unitPath } from '@/entities/course/course.paths';
import { courseHours, unitHours, ufesElectiveGroup, ufesElectiveGroupOrder, type UfesElectiveGroup } from '@/entities/course/brazilianCurriculum';

type Unit = NonNullable<ReturnType<typeof useCourse>['data']>['units'][number];

function groupUnits(units: Unit[]) {
  const groups = new Map<string, { year: number | null; semester: number | null; electiveGroup: UfesElectiveGroup | null; units: Unit[] }>();
  for (const unit of units) {
    const electiveGroup = ufesElectiveGroup(unit.metadata);
    const key = `${unit.year ?? ''}:${unit.semester ?? ''}:${electiveGroup ?? ''}`;
    if (!groups.has(key)) groups.set(key, { year: unit.year, semester: unit.semester, electiveGroup, units: [] });
    groups.get(key)!.units.push(unit);
  }
  return [...groups.values()].sort((a, b) => (a.year ?? 99) - (b.year ?? 99) || (a.semester ?? 99) - (b.semester ?? 99) || ufesElectiveGroupOrder(a.electiveGroup) - ufesElectiveGroupOrder(b.electiveGroup));
}

function groupYears(groups: ReturnType<typeof groupUnits>) {
  const years = new Map<string, { key: string; year: number | null; groups: typeof groups }>();
  for (const group of groups) {
    const key = group.year != null ? String(group.year) : 'other';
    if (!years.has(key)) years.set(key, { key, year: group.year, groups: [] });
    years.get(key)!.groups.push(group);
  }
  return [...years.values()];
}

const FACT_ICONS: Record<string, LucideIcon> = {
  code: Hash, degree: GraduationCap, ects: Award, hours: Clock, duration: Clock, institution: Building2, school: School, language: Languages, units: Layers,
};

export default function CourseDetails() {
  const { slug = '' } = useParams();
  const { t } = useTranslation();
  const location = useLocation();
  const query = useCourse(slug);
  const coverage = useCourseCoverage(query.data?.course.id);
  const courseObjectId = query.data?.course.learning_object_id;
  const materialUnits = (query.data?.units ?? []).map(unit => ({
    learningObjectId: unit.learning_object_id, title: unit.title, code: unit.code, slug: unit.slug,
  }));
  const courseAssets = useCourseLearningAssets(
    courseObjectId,
    materialUnits,
    !query.units.isPending,
  );
  const assetsPending = query.units.isPending ||
    (Boolean(courseObjectId || materialUnits.some(unit => unit.learningObjectId)) && courseAssets.isPending);
  const collections = useLinkedCatalogAssets(query.data?.course.learning_object_id, 'collection');
  const videos = (courseAssets.data?.featured ?? []).map(video => ({
    id: video.id, slug: video.slug, title: video.title, metadata: video.metadata ?? null, source_url: video.sourceUrl,
  }));
  const map = useExploredUnits();
  const anchorReady = Boolean(query.data) && (
    location.hash === '#course-videos' ? videos.length > 0 :
    location.hash === '#course-collections' ? Boolean(collections.data?.length) : true
  );
  useEffect(() => {
    if (!location.hash || location.hash === '#course-materials' || !anchorReady) return;
    const frame = requestAnimationFrame(() => document.getElementById(location.hash.slice(1))?.scrollIntoView());
    return () => cancelAnimationFrame(frame);
  }, [location.hash, anchorReady, slug]);
  if (query.isPending) return <PageState loading />;
  if (query.error) return <PageState title={t('common.error')} description={query.error.message} retry={() => void query.refetch()} />;
  if (!query.data) return <><NoIndex /><PageState title={t('common.notFound')} description={t('common.notFoundDescription')} /></>;
  const { course, units, resource } = query.data;
  const presentation = readCoursePresentation(course.metadata);
  const isEditorialStudyPath = presentation.unitLabels === 'editorial_steps';
  const hasElectives = presentation.unitLabels === 'electives';
  const studyPlanLabel = isEditorialStudyPath ? t('course.editorialPath') : t('course.studyPlan');
  const otherLabel = isEditorialStudyPath ? t('course.editorialSteps') : hasElectives ? t('course.availableElectives') : t('course.otherUnits');
  const plan = safeExternalUrl(course.plan_url);
  const facts = [
    ['code', course.code], ['degree', course.degree_type ? t(`course.degreeTypes.${course.degree_type}`, { defaultValue: course.degree_type }) : null],
    ['ects', course.ects_total != null ? `${course.ects_total} ECTS` : null],
    ['hours', course.ects_total == null && courseHours(course.metadata) != null ? `${courseHours(course.metadata)} h` : null],
    ['duration', course.duration_semesters != null ? t('course.semesters', { count: course.duration_semesters }) : null],
    ['institution', course.institution], ['school', course.school],
    ['language', course.language?.toUpperCase()], ['units', query.units.isSuccess ? String(units.length) : null],
  ].filter((fact): fact is [string, string] => Boolean(fact[1]));
  const years = groupYears(groupUnits(units));
  const enrichedCoverage = mergeCourseMaterialCoverage(units, coverage.data ?? [], courseAssets.data);
  const noteResources: StudyNoteContextResource[] = [
    ...(course.learning_object_id ? [{ id: course.learning_object_id, title: course.title,
      path: `/courses/${encodeURIComponent(course.slug)}`, scope: 'course' as const }] : []),
    ...units.filter(unit => unit.learning_object_id).map(unit => ({
      id: unit.learning_object_id!, title: unit.title,
      path: unitPath(course.slug, unit.slug), scope: 'unit' as const,
    })),
  ];
  const coverageById = new Map(enrichedCoverage.map(row => [row.curricular_unit_id, row]));
  const coverageError = Boolean(query.units.error || coverage.error || courseAssets.error);
  const coverageRetrying = Boolean((coverage.error || courseAssets.error) && (coverage.isFetching || courseAssets.isFetching));
  const coverageLoading = coverage.isPending || assetsPending || coverageRetrying;
  const retryCoverage = () => {
    if (coverage.error) void coverage.refetch();
    if (courseAssets.error) void courseAssets.refetch();
  };
  return <article>
    <PageSeo {...courseMeta(course, { courses: t('nav.courses') })} />
    <Link className="mb-8 inline-flex items-center gap-2 text-sm underline underline-offset-4" to={catalogReturnPath(location.state, '/courses')} state={catalogReturnLinkState(location.state, '/courses')}><ArrowLeft className="h-4 w-4" />{t('nav.courses')}</Link>
    <LearningDetailHeader kind="course" title={course.title} beforeTitle={<><div className="mb-4"><CourseEmblem key={course.slug} course={course} detail /></div></>}>
      {course.summary && course.summary.trim() !== course.title.trim() && <p className="mt-6 max-w-prose text-lg leading-relaxed text-muted-foreground">{course.summary}</p>}
      <div className="mt-6 flex flex-wrap items-center gap-x-7 gap-y-3">
        <ShareButton title={course.title} />
        {units.some(unit => unit.slug) && <BarbarizadorLink course={course.slug} />}
        {course.learning_object_id && <StudyNotesAction scope="course" resource={{ id: course.learning_object_id, slug: course.slug, title: course.title, type: 'course', href: `/courses/${encodeURIComponent(course.slug)}` }} />}
        <Button asChild layout="contextual"><SectionLink hash="#units">
          <BookOpen className="h-4 w-4" aria-hidden="true" />
          {studyPlanLabel}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </SectionLink></Button>
        {(units.length > 0 || course.learning_object_id) && <Button asChild layout="contextual" variant="link"><SectionLink hash="#course-materials">
          {t('courseMaterials.browseMaterials')}<ArrowRight className="h-4 w-4" aria-hidden="true" />
        </SectionLink></Button>}
      </div>
      <SchoolPilotNotice course={course} />
    </LearningDetailHeader>
    <CourseSectionNavigation studyPlanLabel={studyPlanLabel} hasMaterials={Boolean(units.length || course.learning_object_id)}
      hasNotes={noteResources.length > 0} hasVideos={videos.length > 0} hasCollections={Boolean(collections.data?.length)} />
    <section aria-labelledby="units" className="mt-8 border-t border-foreground pt-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <LearningSectionHeading id="units" size="large">{studyPlanLabel}</LearningSectionHeading>
        {!!units.length && <Link to={`/units?course=${encodeURIComponent(course.slug)}`} className="inline-flex items-center gap-2 text-sm font-semibold underline underline-offset-4">{t('course.filterUnits')}<ArrowRight className="h-4 w-4" /></Link>}
      </div>
      {(coverage.error || courseAssets.error) && (coverageRetrying ? <PageState compact loading /> :
        <PageState compact level="h3" description={t('courseUnitFinder.coverageUnavailable')} retry={retryCoverage} />)}
      <CourseUnitQuickFinder courseSlug={course.slug} units={units} coverage={enrichedCoverage} coverageLoading={coverageLoading} coverageError={coverageError} />
      {!!coverage.data?.length && !coverageLoading && !coverageError && <p className="mt-4 text-sm text-muted-foreground" aria-live="polite">
        {t('course.coverageSummary', { videos: enrichedCoverage.filter(unit => unit.video_count > 0).length, units: units.length, readings: enrichedCoverage.filter(unit => unit.reading_count > 0).length })}
        {enrichedCoverage.some(unit => unit.playlist_count > 0) && <> · {t('course.playlistCoverage', { count: enrichedCoverage.filter(unit => unit.playlist_count > 0).length })}</>}
        {enrichedCoverage.some(unit => unit.guide_count > 0) && <> · {t('course.guideCoverage', { count: enrichedCoverage.filter(unit => unit.guide_count > 0).length })}</>}
      </p>}
      {map.ready && !!units.length && <CourseMapSummary explored={countExplored(units, map.explored)} total={units.length} />}
      {isEditorialStudyPath && units.some(unit => readEditorialStudyTarget(unit.metadata)) && <p className="mt-3 max-w-prose text-sm text-muted-foreground">{t('unit.progression.recommendedNotice')}</p>}
      {query.units.isPending && <PageState compact loading />}
      {query.units.error && <PageState compact title={t('common.error')} description={query.units.error.message} retry={() => void query.units.refetch()} />}
      {query.units.isSuccess && !units.length && <PageState level="h3" title={t('catalog.noUnits')} description={t('catalog.noUnitsDescription')} />}
      {(presentation.curriculum === 'placements' || hasCurriculumPlacements(units)) ? (
        <UalgCurriculum program={course.code} courseSlug={course.slug} units={units} coverage={enrichedCoverage} coverageReady={!coverageLoading && !coverageError} explored={map.explored} />
      ) : <>
      {years.length > 1 && <nav aria-label={t('course.jumpToYear')} className="mt-6 flex flex-wrap gap-2">
        {years.map(year => <SectionLink key={year.key} hash={`#year-${year.key}`} className="border border-foreground bg-card px-4 py-1.5 text-sm font-medium transition-colors hover:bg-brand-cyan hover:text-brand-ink">
          {year.year != null ? t('catalog.year', { value: year.year }) : otherLabel}
        </SectionLink>)}
      </nav>}
      {years.map(year => <section key={year.key} id={`year-${year.key}`} aria-labelledby={`year-${year.key}-title`} className="mt-12 scroll-mt-28">
        <h3 id={`year-${year.key}-title`} className="text-2xl font-semibold">{year.year != null ? t('catalog.year', { value: year.year }) : otherLabel}</h3>
        {year.year == null && hasElectives && <p className="mt-3 max-w-prose text-sm text-muted-foreground">{t('course.ufesElectiveNotice')}</p>}
        <div className="mt-5 grid gap-8 xl:grid-cols-2">
          {year.groups.map(group => {
            const groupLabel = group.electiveGroup && hasElectives
              ? t(`course.electiveGroups.${group.electiveGroup}`)
              : group.semester != null ? t('catalog.semester', { value: group.semester }) : otherLabel;
            return <section key={`${group.year}:${group.semester}:${group.electiveGroup ?? ''}`} aria-label={groupLabel} className="min-w-0">
              <div className="flex items-baseline justify-between gap-4 border-b border-foreground pb-2">
                <h4 className="font-semibold">{groupLabel}</h4>
                <p className="font-mono text-xs tabular-nums text-muted-foreground">{isEditorialStudyPath ? t('course.editorialStepCount', { count: group.units.length }) : t('course.termSummary', { count: group.units.length })}{countExplored(group.units, map.explored) > 0 && ` · ${t('courseMap.groupExplored', { count: countExplored(group.units, map.explored) })}`}</p>
              </div>
              <ol className="divide-y divide-input">{group.units.map(unit =>
                <CourseCurriculumRow key={unit.id} courseSlug={course.slug} unit={unit}
                  coverage={coverageById.get(unit.id)} coverageReady={!coverageLoading && !coverageError}
                  explored={Boolean(unit.code && map.explored.has(unit.code))}
                  studyTarget={isEditorialStudyPath ? readEditorialStudyTarget(unit.metadata) : null}
                  credits={ectsVerificationPending(unit.metadata) ? t('ualgCurriculum.ectsPending')
                    : unit.ects != null ? `${unit.ects} ECTS`
                    : unitHours(unit.metadata) != null ? `${unitHours(unit.metadata)} h` : null} />
              )}</ol>
            </section>;
          })}
        </div>
      </section>)}
      </>}
    </section>

    <div className="grid gap-12 py-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0">
        {course.description_html ? <SafeHtml html={course.description_html} />
          : !!units.length && <p className="max-w-prose text-lg leading-relaxed">{t('course.planIntro', { count: units.length, years: years.filter(year => year.year != null).length })}</p>}
        {resource && <Link className="mt-6 inline-flex items-center gap-2 font-semibold underline underline-offset-4" to={`/resources/${resource.slug}`}>{resource.title}<ArrowUpRight className="h-4 w-4" /></Link>}
      </div>
      <aside aria-labelledby="facts" className="self-start border border-foreground bg-card lg:sticky lg:top-28">
        <h2 id="facts" className="border-b border-foreground bg-primary px-5 py-3 text-sm font-semibold text-brand-ink">{t('course.facts')}</h2>
        <LearningFacts facts={facts.map(([key, value]) => ({ key, label: t(`course.${key}`), value, icon: FACT_ICONS[key] }))} />
        {plan && <a href={plan} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between gap-2 border-t border-input px-5 py-3 text-sm font-semibold transition-colors hover:bg-primary hover:text-brand-ink">{isEditorialStudyPath ? t('course.sourceMaterials') : t('course.plan')}<ArrowUpRight className="h-4 w-4" /></a>}
      </aside>
    </div>
    {presentation.sections.includes('media_lab') && <CommunicationMediaLab unitCodes={units.flatMap(unit => unit.code ? [unit.code] : [])} />}
    {presentation.sections.includes('newsroom_challenge') && <CommunicationNewsroomChallenge />}
    <div id="course-notes" tabIndex={-1} className="mb-12 scroll-mt-28"><StudyNotesReview kind="course" resources={noteResources} /></div>
    {videos.length > 0 && <VideoMosaic id="course-videos" className="mb-12" title={t('course.videosTitle')} description={t('course.videosText', { count: units.length })} videos={videos}
      action={<SectionLink hash="#units" className="inline-flex items-center gap-2 text-sm font-semibold text-primary underline underline-offset-4">{studyPlanLabel}<ArrowRight className="h-4 w-4" aria-hidden="true" /></SectionLink>} />}
    {presentation.sections.includes('year_journey') && <IfesLearningJourney courseSlug={course.slug} courseCode={course.code} />}
    {!!collections.data?.length && <section aria-labelledby="course-collections" className="mb-12 border-t border-foreground pt-9">
      <LearningSectionHeading id="course-collections">{t('courseCollections.title')}</LearningSectionHeading>
      <p className="mt-3 max-w-prose text-sm text-muted-foreground">{t('courseCollections.notice')}</p>
      <ul className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {collections.data.map(collection => <li key={collection.id}>
          <Link to={`/resources/${encodeURIComponent(collection.slug)}`} className="group flex h-full flex-col gap-3 border border-input border-t-4 border-t-brand-cyan bg-card p-5 transition-colors hover:border-foreground hover:bg-brand-cyan/10">
            <span className="text-lg font-semibold group-hover:underline group-hover:underline-offset-4">{collection.title}</span>
            {collection.description && <span className="line-clamp-3 text-sm text-muted-foreground">{collection.description}</span>}
            <span className="mt-auto inline-flex items-center gap-1 pt-2 text-xs font-semibold">{t('courseCollections.open')}<ArrowUpRight className="h-4 w-4" /></span>
          </Link>
        </li>)}
      </ul>
    </section>}
    <CourseLearningMaterials key={course.slug} courseSlug={course.slug} units={materialUnits}
      assets={{ data: courseAssets.data, isPending: assetsPending, error: courseAssets.error, retry: () => void courseAssets.refetch() }} />
    {presentation.sections.includes('curriculum_archive') && <CurriculumArchive courseId={course.id} />}
  </article>;
}
