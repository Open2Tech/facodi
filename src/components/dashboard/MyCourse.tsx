import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight } from 'lucide-react';
import { CourseEmblem } from '@/components/course/CourseEmblem';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/useAuth';
import { usePublicCourses, useUnits, useResource } from '@/features/courses/queries/useCourses';
import { courseYears, readStudyChoice, saveStudyChoice, type StudyChoice } from '@/entities/auth/studyChoice';
import { unitPath, moduleInUnitPath } from '@/entities/course/course.paths';
import { curricularProgressEnabled, summarizeCurricularUnitProgress, recommendCurricularModule } from '@/entities/course/curricularProgress';
import { useCurricularProgress } from '@/features/courses/queries/useCurricularProgress';
import { SequenceProgress } from '@/components/sequence/SequenceProgress';
import { cn } from '@/lib/utils';
import { PageState } from '@/components/layout/PageState';
import { learningActionClass } from '@/components/layout/learningActionClass';
import { LearningCardTitle, learningRowFocus } from '@/components/layout/LearningCard';

const SELECT = 'h-11 w-full min-w-0 border border-input bg-background px-3 text-sm disabled:cursor-not-allowed disabled:opacity-50';

export interface MyCourseOption { slug: string; title: string; code: string | null; duration_semesters: number | null }
export interface MyCourseUnit { id: string; slug: string; title: string; semester: number | null; ects: number | null }

/**
 * First-access guide: the learner names their course (and year, if they want). From then on the dashboard
 * lists that year's curricular units. The choice lives in the learner's own auth metadata, nowhere public.
 */
export function MyCourse({ className }: { className?: string }) {
  const { user, loading } = useAuth();
  const choice = readStudyChoice(user?.user_metadata);
  const courses = usePublicCourses();
  const units = useUnits({ search: '', language: '', page: 1, course: choice?.course, year: choice?.year ?? undefined }, !!choice);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Placeholder pages can still belong to a previous course/year: never use them to enable private reads.
  const optedUnits = choice && units.isSuccess && !units.isPlaceholderData
    ? units.data.items.filter(unit => unit.courses.slug === choice.course && curricularProgressEnabled(unit.metadata))
    : [];
  const progressUser = !loading && user && !user.is_anonymous && !editing && !saving && optedUnits.length
    ? user.id : undefined;
  const progress = useCurricularProgress(progressUser, choice?.course ?? '');
  const progressByUnit = new Map<string, { total: number; completed: number }>();
  if (progressUser && progress.isSuccess) {
    for (const unit of optedUnits) {
      const summary = summarizeCurricularUnitProgress(unit.slug, progress.data);
      if (summary) progressByUnit.set(unit.id, summary);
    }
  }
  const recommendation = progressUser && progress.isSuccess
    ? recommendCurricularModule(optedUnits, progress.data) : undefined;
  const suggestedModule = useResource(recommendation?.moduleSlug ?? '', !!recommendation);
  const suggested = recommendation && suggestedModule.isSuccess && suggestedModule.data?.id === recommendation.moduleId &&
    suggestedModule.data.object_type === 'module' && suggestedModule.data.published && suggestedModule.data.status === 'active'
    ? { title: suggestedModule.data.title, unitTitle: recommendation.unitTitle, started: recommendation.started,
        href: moduleInUnitPath(recommendation.moduleSlug, choice!.course, recommendation.unitSlug) }
    : undefined;
  if (!user) return null;
  const save = async (next: StudyChoice | null) => {
    setSaving(true); setError(null);
    try { await saveStudyChoice(next); setEditing(false); }
    catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setSaving(false); }
  };
  return <MyCourseView className={className} courses={courses.data ?? []} choice={choice} editing={editing || !choice}
    units={choice && units.isSuccess && !units.isPlaceholderData ? units.data.items.filter(unit => unit.courses.slug === choice.course) : null}
    unitsTotal={choice && units.isSuccess && !units.isPlaceholderData ? units.data.total : 0}
    unitsLoading={!!choice && (units.isPending || units.isPlaceholderData)} unitsError={!!choice && units.isError} onRetryUnits={() => void units.refetch()}
    coursesLoading={courses.isPending} coursesError={courses.isError} onRetryCourses={() => void courses.refetch()}
    progressByUnit={progressByUnit} suggested={suggested} saving={saving} error={error} onSave={save} onEdit={() => setEditing(true)} onCancel={choice ? () => setEditing(false) : undefined} />;
}

export function MyCourseView({ className, courses, choice, editing, units, unitsTotal, unitsLoading, unitsError, onRetryUnits, coursesLoading, coursesError, onRetryCourses, progressByUnit, suggested, saving, error, onSave, onEdit, onCancel }: {
  className?: string; courses: MyCourseOption[]; choice: StudyChoice | null; editing: boolean;
  units: MyCourseUnit[] | null; unitsTotal: number; unitsLoading: boolean; saving: boolean; error: string | null;
  unitsError?: boolean; onRetryUnits?: () => void; coursesLoading?: boolean; coursesError?: boolean; onRetryCourses?: () => void;
  suggested?: { title: string; unitTitle: string; started: boolean; href: string };
  progressByUnit?: ReadonlyMap<string, { total: number; completed: number }>;
  onSave: (choice: StudyChoice | null) => void; onEdit: () => void; onCancel?: () => void;
}) {
  const { t } = useTranslation();
  const [draftCourse, setDraftCourse] = useState(choice?.course ?? '');
  const [draftYear, setDraftYear] = useState(choice?.year ? String(choice.year) : '');
  const course = courses.find(item => item.slug === choice?.course);
  const draft = courses.find(item => item.slug === draftCourse);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (draftCourse) onSave({ course: draftCourse, year: draftYear ? Number(draftYear) : null });
  };
  const eyebrow = <p className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.1em] text-muted-foreground">
    <span className="h-2.5 w-2.5 border border-foreground bg-brand-cyan" aria-hidden="true" />{t('myCourse.eyebrow')}
  </p>;

  if (editing) return <section aria-labelledby="my-course" className={cn('min-w-0 border border-foreground border-t-4 border-t-brand-cyan bg-card p-4 sm:p-8', className)}>
    {eyebrow}
    <h2 id="my-course" tabIndex={-1} className="mt-3 scroll-mt-28 text-2xl font-semibold tracking-[-0.02em] sm:text-3xl">{t('myCourse.pickTitle')}</h2>
    <p className="mt-2 max-w-prose text-muted-foreground">{t('myCourse.pickText')}</p>
    {coursesError ? <PageState compact description={t('common.error')} retry={onRetryCourses} /> : coursesLoading ? <PageState compact loading /> : <form onSubmit={submit} className="mt-6 grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,10rem)_auto] md:items-end">
      <label className="block min-w-0 space-y-2 text-sm">
        <span className="block font-medium">{t('myCourse.course')}</span>
        <select className={SELECT} value={draftCourse} required disabled={saving}
          onChange={event => { setDraftCourse(event.target.value); setDraftYear(''); }}>
          <option value="">{t('myCourse.coursePlaceholder')}</option>
          {courses.map(item => <option key={item.slug} value={item.slug}>{item.title}</option>)}
        </select>
      </label>
      <label className="block min-w-0 space-y-2 text-sm">
        <span className="block font-medium">{t('myCourse.year')}</span>
        <select className={SELECT} value={draftYear} disabled={saving || !draftCourse} onChange={event => setDraftYear(event.target.value)}>
          <option value="">{t('myCourse.allYears')}</option>
          {courseYears(draft?.duration_semesters).map(year => <option key={year} value={year}>{t('catalog.year', { value: year })}</option>)}
        </select>
      </label>
      <Button type="submit" className={learningActionClass()} disabled={saving || !draftCourse}>{t('myCourse.save')}</Button>
    </form>}
    {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
    <p className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm">
      {onCancel
        ? <button type="button" onClick={onCancel} className="font-semibold underline underline-offset-4">{t('common.cancel')}</button>
        : <Link to="/resources" className="font-semibold underline underline-offset-4">{t('myCourse.byTopic')}</Link>}
      {choice && <button type="button" disabled={saving} onClick={() => onSave(null)} className="text-muted-foreground underline underline-offset-4">{t('myCourse.clear')}</button>}
    </p>
  </section>;

  const allHref = `/units?course=${encodeURIComponent(choice?.course ?? '')}${choice?.year ? `&year=${choice.year}` : ''}`;
  return <section aria-labelledby="my-course" className={cn('min-w-0 border border-foreground border-t-4 border-t-brand-cyan bg-card p-4 sm:p-8', className)}>
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        {eyebrow}
        <h2 id="my-course" tabIndex={-1} className="mt-3 scroll-mt-28 flex items-start gap-3 text-2xl font-semibold tracking-[-0.02em] sm:text-3xl">
          {course ? <Link to={`/courses/${encodeURIComponent(course.slug)}`} className="inline-flex min-w-0 items-center gap-3 underline decoration-1 underline-offset-4 hover:decoration-2 focus-visible:outline-ring">
            <CourseEmblem course={course} />
            <span className="min-w-0 [overflow-wrap:anywhere]">{course.title}</span>
          </Link> : choice?.course}
        </h2>
        {choice?.year && <p className="mt-1 text-muted-foreground">{t('catalog.year', { value: choice.year })}</p>}
      </div>
      <button type="button" onClick={() => { setDraftCourse(choice?.course ?? ''); setDraftYear(choice?.year ? String(choice.year) : ''); onEdit(); }} className={learningActionClass('link')}>{t('myCourse.change')}</button>
    </div>
    {suggested && <div className="mt-6 border border-input border-l-4 border-l-brand-mint bg-card p-4">
      <h3 className="text-sm font-semibold">{t('curricularProgress.suggestion')}</h3>
      <p className="mt-1 text-xs text-muted-foreground">{suggested.unitTitle} · {t(suggested.started ? 'curricularProgress.resumeReason' : 'curricularProgress.exploreReason')}</p>
      <Link to={suggested.href} className="group mt-2 flex min-h-11 items-center justify-between gap-3 font-semibold underline underline-offset-4 focus-visible:outline-ring">
        <span className="min-w-0 break-words">{suggested.title}</span><ArrowRight className="size-4 shrink-0" aria-hidden="true" />
      </Link>
    </div>}
    {unitsError
      ? <PageState compact description={t('common.error')} retry={onRetryUnits} />
      : unitsLoading
      ? <PageState compact loading />
      : units?.length
        ? <ul className="mt-6 grid gap-px border border-input bg-input sm:grid-cols-2">
            {units.map(unit => <li key={unit.id} className="flex min-w-0 flex-col bg-background">
              <Link to={unitPath(choice!.course, unit.slug)} className={cn('group flex min-h-11 flex-1 items-center justify-between gap-3 p-4 hover:bg-muted', learningRowFocus)}>
                <span className="min-w-0">
                  <LearningCardTitle className="block [overflow-wrap:anywhere]">{unit.title}</LearningCardTitle>
                  {unit.semester && <span className="mt-1 block text-sm text-muted-foreground">{t('myCourse.semester', { value: unit.semester })}</span>}
                </span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </Link>
              {progressByUnit?.has(unit.id) && <div className="px-4 pb-4">
                <p className="mb-2 text-xs text-muted-foreground">{t('curricularProgress.title')}</p>
                <SequenceProgress {...progressByUnit.get(unit.id)!}
                  label={`${unit.title} · ${t('curricularProgress.title')}`} />
              </div>}
            </li>)}
          </ul>
        : <PageState compact description={t('myCourse.noUnits')} />}
    {!!progressByUnit?.size && <p className="mt-4 text-xs text-muted-foreground">{t('ifesProgress.generalDisclaimer')}</p>}
    {unitsTotal > (units?.length ?? 0) && <p className="mt-4 text-sm">
      <Link to={allHref} className="font-semibold underline underline-offset-4">{t('myCourse.allUnits', { count: unitsTotal })}</Link>
    </p>}
  </section>;
}
