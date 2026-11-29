import { CurricularUnitLink } from '@/components/course/CurricularUnitLink';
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
import { useCourse, useFeaturedVideos } from '@/features/courses/queries/useCourses';
import { useCourseCoverage } from '@/features/courses/queries/useCourseCoverage';
import { useCourseLearningAssets } from '@/features/courses/queries/useCourseLearningAssets';
import { hasCourseStudyMaterials, mergeCourseMaterialCoverage } from '@/entities/course/courseMaterialCoverage';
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
import { CourseMapSummary, ExploredMark } from '@/components/course/CourseMap';
import { useExploredUnits } from '@/features/milestones/useExploredUnits';
import { countExplored } from '@/entities/sequence/courseMap';
import { hasCurriculumPlacements } from '@/entities/course/ualgCurriculum';
import { PageState } from '@/components/layout/PageState';
import { SectionLink } from '@/components/layout/SectionLink';
import { ShareButton } from '@/components/share/ShareButton';
import { catalogReturnPath, safeExternalUrl } from '@/shared/lib/navigation';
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
  const courseAssets = useCourseLearningAssets(
    query.data?.course.learning_object_id,
    (query.data?.units ?? []).map(unit => ({ learningObjectId: unit.learning_object_id, title: unit.title })),
  );
  const collections = useLinkedCatalogAssets(query.data?.course.learning_object_id, 'collection');
  const unitObjects = (query.data?.units ?? []).flatMap(unit => unit.learning_object_id ? [unit.learning_object_id] : []);
  const videos = useFeaturedVideos(6, unitObjects, unitObjects.length > 0);
  const map = useExploredUnits();
  useEffect(() => {
    if (!location.hash || location.hash === '#course-materials' || !query.data) return;
    const frame = requestAnimationFrame(() => document.getElementById(location.hash.slice(1))?.scrollIntoView());
    return () => cancelAnimationFrame(frame);
  }, [location.hash, query.data]);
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
    ['language', course.language?.toUpperCase()], ['units', String(units.length)],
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
  const coverageLoading = coverage.isPending || courseAssets.isPending;
  const coverageError = Boolean(coverage.error || courseAssets.error);
  return <article>
    <PageSeo {...courseMeta(course, { courses: t('nav.courses') })} />
    <Link className="mb-8 inline-flex items-center gap-2 text-sm underline underline-offset-4" to={catalogReturnPath(location.state, '/courses')}><ArrowLeft className="h-4 w-4" />{t('nav.courses')}</Link>
    <header className="border-b border-foreground border-t-4 border-t-primary pb-10 pt-6">
      <div className="mb-4"><CourseEmblem key={course.slug} course={course} detail /></div>
      <h1 className="max-w-4xl text-4xl font-semibold leading-[1.05] tracking-[-0.03em] sm:text-6xl">{course.title}</h1>
      {course.summary && course.summary.trim() !== course.title.trim() && <p className="mt-6 max-w-prose text-lg leading-relaxed text-muted-foreground">{course.summary}</p>}
      <div className="mt-6 flex flex-wrap items-center gap-x-7 gap-y-3">
        <ShareButton title={course.title} />
        {course.learning_object_id && <StudyNotesAction scope="course" resource={{ id: course.learning_object_id, slug: course.slug, title: course.title, type: 'course', href: `/courses/${encodeURIComponent(course.slug)}` }} />}
        <SectionLink hash="#units"
          className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <BookOpen className="h-4 w-4" aria-hidden="true" />
          {studyPlanLabel}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </SectionLink>
        {(units.length > 0 || course.learning_object_id) && <SectionLink hash="#course-materials"
          className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {t('courseMaterials.browseMaterials')}<ArrowRight className="h-4 w-4" aria-hidden="true" />
        </SectionLink>}
      </div>
    </header>
    <section aria-labelledby="units" className="border-t border-foreground pt-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 id="units" className="scroll-mt-28 text-3xl font-semibold tracking-[-0.02em]">{studyPlanLabel}</h2>
        {!!units.length && <Link to={`/units?course=${encodeURIComponent(course.slug)}`} className="inline-flex items-center gap-2 text-sm font-semibold underline underline-offset-4">{t('course.filterUnits')}<ArrowRight className="h-4 w-4" /></Link>}
      </div>
      <CourseUnitQuickFinder courseSlug={course.slug} units={units} coverage={enrichedCoverage} coverageLoading={coverageLoading} coverageError={coverageError} />
      {!!coverage.data?.length && !coverageLoading && !coverageError && <p className="mt-4 text-sm text-muted-foreground" aria-live="polite">
        {t('course.coverageSummary', { videos: enrichedCoverage.filter(unit => unit.video_count > 0).length, units: units.length, readings: enrichedCoverage.filter(unit => unit.reading_count > 0).length })}
        {enrichedCoverage.some(unit => unit.playlist_count > 0) && <> · {t('course.playlistCoverage', { count: enrichedCoverage.filter(unit => unit.playlist_count > 0).length })}</>}
        {enrichedCoverage.some(unit => unit.guide_count > 0) && <> · {t('course.guideCoverage', { count: enrichedCoverage.filter(unit => unit.guide_count > 0).length })}</>}
      </p>}
      {map.ready && !!units.length && <CourseMapSummary explored={countExplored(units, map.explored)} total={units.length} />}
      {!units.length && <PageState level="h3" title={t('catalog.noUnits')} description={t('catalog.noUnitsDescription')} />}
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
              <ol className="divide-y divide-input">{group.units.map(unit => {
                const media = coverageById.get(unit.id);
                const visible = !coverageLoading && !coverageError && media && hasCourseStudyMaterials(media);
                return <li key={unit.id}>
                  <CurricularUnitLink courseSlug={course.slug} unitSlug={unit.slug} state={location.state} className="-mx-2 group grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 gap-y-1 px-2 py-3 transition-colors hover:bg-primary/10">
                    <span className="min-w-0">
                      <span className="font-medium group-hover:underline group-hover:underline-offset-4">{unit.title}</span>
                      {visible && <span className="ml-2 inline-grid h-5 w-5 place-items-center border border-foreground bg-brand-mint align-middle text-brand-ink" title={t('course.hasResource')}><BookOpen className="h-3.5 w-3.5" aria-hidden="true" /><span className="sr-only">{t('course.hasResource')}</span></span>}
                      {unit.code && map.explored.has(unit.code) && <ExploredMark />}
                      {unit.code && <span className="block font-mono text-xs text-muted-foreground">{unit.code}</span>}
                      {!coverageLoading && !coverageError && !!media?.video_count && <span className="block text-xs text-muted-foreground">{t('unit.videoChip', { count: media.video_count })}</span>}
                       {!coverageLoading && !coverageError && !!media?.playlist_count && <span className="block text-xs text-muted-foreground">{t('course.playlistChip', { count: media.playlist_count })}</span>}
                       {!coverageLoading && !coverageError && !!media?.guide_count && <span className="block text-xs text-muted-foreground">{t('course.guideChip', { count: media.guide_count })}</span>}
                    </span>
                    {unit.ects != null ? <span className="font-mono text-sm tabular-nums text-muted-foreground">{unit.ects} ECTS</span>
                      : unitHours(unit.metadata) != null ? <span className="font-mono text-sm tabular-nums text-muted-foreground">{unitHours(unit.metadata)} h</span> : null}
                  </CurricularUnitLink>
                </li>;
              })}</ol>
            </section>;
          })}
        </div>
      </section>)}
      </>}
    </section>

    <div className="grid gap-12 py-10 lg:grid-cols-[1fr_20rem]">
      <div className="min-w-0">
        {course.description_html ? <SafeHtml html={course.description_html} />
          : !!units.length && <p className="max-w-prose text-lg leading-relaxed">{t('course.planIntro', { count: units.length, years: years.filter(year => year.year != null).length })}</p>}
        {resource && <Link className="mt-6 inline-flex items-center gap-2 font-semibold underline underline-offset-4" to={`/resources/${resource.slug}`}>{resource.title}<ArrowUpRight className="h-4 w-4" /></Link>}
      </div>
      <aside aria-labelledby="facts" className="self-start border border-foreground bg-card lg:sticky lg:top-28">
        <h2 id="facts" className="border-b border-foreground bg-primary px-5 py-3 text-sm font-semibold text-brand-ink">{t('course.facts')}</h2>
        <dl className="divide-y divide-input">{facts.map(([key, value]) => <div key={key} className="flex justify-between gap-4 px-5 py-3 text-sm">
          <dt className="flex items-center gap-2 text-muted-foreground">{(() => { const Icon = FACT_ICONS[key]; return Icon && <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />; })()}{t(`course.${key}`)}</dt><dd className="text-right font-mono tabular-nums">{value}</dd>
        </div>)}</dl>
        {plan && <a href={plan} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between gap-2 border-t border-input px-5 py-3 text-sm font-semibold transition-colors hover:bg-primary hover:text-brand-ink">{isEditorialStudyPath ? t('course.sourceMaterials') : t('course.plan')}<ArrowUpRight className="h-4 w-4" /></a>}
      </aside>
    </div>
    {presentation.sections.includes('media_lab') && <CommunicationMediaLab unitCodes={units.flatMap(unit => unit.code ? [unit.code] : [])} />}
    {presentation.sections.includes('newsroom_challenge') && <CommunicationNewsroomChallenge />}
    <div className="mb-12"><StudyNotesReview kind="course" resources={noteResources} /></div>
    {!!videos.data?.length && <VideoMosaic id="course-videos" className="mb-12" title={t('course.videosTitle')} description={t('course.videosText', { count: units.length })} videos={videos.data}
      action={<SectionLink hash="#units" className="inline-flex items-center gap-2 text-sm font-semibold text-primary underline underline-offset-4">{studyPlanLabel}<ArrowRight className="h-4 w-4" aria-hidden="true" /></SectionLink>} />}
    {presentation.sections.includes('year_journey') && <IfesLearningJourney courseSlug={course.slug} courseCode={course.code} />}
    {!!collections.data?.length && <section aria-labelledby="course-collections" className="mb-12 border-t border-foreground pt-9">
      <h2 id="course-collections" className="text-2xl font-semibold tracking-[-0.02em]">{t('courseCollections.title')}</h2>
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
    <CourseLearningMaterials key={course.slug} courseSlug={course.slug} courseObjectId={course.learning_object_id}
      units={units.map(unit => ({ learningObjectId: unit.learning_object_id, title: unit.title, code: unit.code, slug: unit.slug }))} />
    {presentation.sections.includes('curriculum_archive') && <CurriculumArchive courseId={course.id} />}
  </article>;
}
