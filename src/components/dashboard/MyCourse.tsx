import { useState, type FormEvent } from 'react';
import * as stylex from '@stylexjs/stylex';
import type { StyleXStyles } from '@stylexjs/stylex';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight } from 'lucide-react';
import { CourseEmblem } from '@/components/course/CourseEmblem';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/useAuth';
import { usePublicCourses, useUnits } from '@/features/courses/queries/useCourses';
import { useResource } from '@/features/library/useLibrary';
import { courseYears, readStudyChoice, saveStudyChoice, type StudyChoice } from '@/entities/auth/studyChoice';
import { unitPath, moduleInUnitPath } from '@/entities/course/course.paths';
import { curricularProgressEnabled, summarizeCurricularUnitProgress, recommendCurricularModule } from '@/entities/course/curricularProgress';
import { useCurricularProgress } from '@/features/courses/queries/useCurricularProgress';
import { SequenceProgress } from '@/components/sequence/SequenceProgress';
import { PageState } from '@/components/layout/PageState';
import { NativeSelect } from '@/components/ui/native-select';
import { breakpoints, dimensions, fonts, motion, spacing, timings } from '@/shared/design/constants.stylex';
import { colors } from '@/shared/design/tokens.stylex';

type MyCourseXStyle = StyleXStyles<{ marginTop?: string }>;

const focusRing = {
  outlineStyle: { default: 'none', ':focus-visible': 'solid' },
  outlineWidth: '2px',
  outlineOffset: '2px',
  outlineColor: colors.ring,
} as const;

const styles = stylex.create({
  section: {
    minWidth: 0,
    borderWidth: dimensions.borderThin,
    borderStyle: 'solid',
    borderColor: colors.foreground,
    borderTopWidth: '4px',
    borderTopColor: colors.brandCyan,
    backgroundColor: colors.card,
    padding: { default: spacing.md, [breakpoints.small]: spacing.xl },
  },
  eyebrow: {
    display: 'flex',
    alignItems: 'center',
    gap: spacing.xs,
    fontFamily: fonts.mono,
    fontSize: '0.75rem',
    lineHeight: '1rem',
    textTransform: 'uppercase',
    letterSpacing: '0.1em',
    color: colors.mutedForeground,
  },
  marker: {
    width: '0.625rem',
    height: '0.625rem',
    flexShrink: 0,
    borderWidth: dimensions.borderThin,
    borderStyle: 'solid',
    borderColor: colors.foreground,
    backgroundColor: colors.brandCyan,
  },
  heading: {
    marginTop: spacing.sm,
    scrollMarginTop: '7rem',
    fontSize: { default: '1.5rem', [breakpoints.small]: '1.875rem' },
    lineHeight: { default: '2rem', [breakpoints.small]: '2.25rem' },
    fontWeight: 600,
    letterSpacing: '-0.02em',
  },
  muted: { color: colors.mutedForeground },
  intro: { marginTop: spacing.xs, maxWidth: '65ch' },
  year: { marginTop: spacing.xxs },
  form: {
    display: 'grid',
    gap: spacing.md,
    marginTop: spacing.lg,
    alignItems: { default: 'stretch', '@media (min-width: 768px)': 'end' },
    gridTemplateColumns: { default: 'minmax(0, 1fr)', '@media (min-width: 768px)': 'minmax(0, 1fr) minmax(0, 10rem) auto' },
  },
  field: { display: 'grid', minWidth: 0, gap: spacing.xs, fontSize: '0.875rem', lineHeight: '1.25rem' },
  fieldLabel: { fontWeight: 500 },
  error: { marginTop: spacing.sm, fontSize: '0.875rem', lineHeight: '1.25rem', color: colors.destructive },
  actions: { display: 'flex', flexWrap: 'wrap', columnGap: spacing.lg, marginTop: spacing.sm },
  summary: { display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: spacing.md },
  summaryText: { minWidth: 0 },
  courseLink: {
    display: 'inline-flex',
    minWidth: 0,
    alignItems: 'center',
    gap: spacing.sm,
    textDecorationLine: 'underline',
    textDecorationThickness: { default: '1px', ':hover': '2px' },
    textUnderlineOffset: '4px',
    ...focusRing,
  },
  wrap: { minWidth: 0, overflowWrap: 'anywhere' },
  suggestion: {
    marginTop: spacing.lg,
    borderWidth: dimensions.borderThin,
    borderStyle: 'solid',
    borderColor: colors.input,
    borderLeftWidth: '4px',
    borderLeftColor: colors.brandMint,
    backgroundColor: colors.card,
    padding: spacing.md,
  },
  suggestionTitle: { fontSize: '0.875rem', lineHeight: '1.25rem', fontWeight: 600 },
  small: { fontSize: '0.75rem', lineHeight: '1rem' },
  reason: { marginTop: spacing.xxs },
  suggestionLink: {
    display: 'flex',
    minHeight: dimensions.touch,
    marginTop: spacing.xs,
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    fontWeight: 600,
    textDecorationLine: 'underline',
    textUnderlineOffset: '4px',
    ...focusRing,
  },
  arrow: { width: '1rem', height: '1rem', flexShrink: 0 },
  units: {
    display: 'grid',
    gap: dimensions.borderThin,
    marginTop: spacing.lg,
    gridTemplateColumns: { default: 'minmax(0, 1fr)', [breakpoints.small]: 'repeat(2, minmax(0, 1fr))' },
    borderWidth: dimensions.borderThin,
    borderStyle: 'solid',
    borderColor: colors.input,
    backgroundColor: colors.input,
  },
  unit: { display: 'flex', minWidth: 0, flexDirection: 'column', backgroundColor: colors.background },
  unitLink: {
    display: 'flex',
    flexGrow: 1,
    minHeight: dimensions.touch,
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    padding: spacing.md,
    backgroundColor: { default: 'transparent', ':hover': colors.muted },
    outlineStyle: 'none',
    boxShadow: { default: 'none', ':focus-visible': `inset 0 0 0 2px ${colors.ring}` },
    transitionProperty: 'background-color',
    transitionDuration: { default: timings.fast, [motion.reduced]: '0s' },
  },
  unitTitle: {
    display: 'block',
    minWidth: 0,
    fontWeight: 600,
    lineHeight: 1.375,
    overflowWrap: 'anywhere',
    textDecorationLine: { default: 'none', [stylex.when.ancestor(':hover')]: 'underline', [stylex.when.ancestor(':focus-visible')]: 'underline' },
    textDecorationThickness: '2px',
    textUnderlineOffset: '4px',
  },
  semester: { display: 'block', marginTop: spacing.xxs, fontSize: '0.875rem', lineHeight: '1.25rem' },
  unitProgress: { paddingInline: spacing.md, paddingBottom: spacing.md },
  progressLabel: { marginBottom: spacing.xs },
  footnote: { marginTop: spacing.md },
  allUnits: { marginTop: spacing.xs },
});


export interface MyCourseOption { slug: string; title: string; code: string | null; duration_semesters: number | null }
export interface MyCourseUnit { id: string; slug: string; title: string; semester: number | null; ects: number | null }

/**
 * First-access guide: the learner names their course (and year, if they want). From then on the dashboard
 * lists that year's curricular units. The choice lives in the learner's own auth metadata, nowhere public.
 */
export function MyCourse({ xstyle }: { xstyle?: MyCourseXStyle }) {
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
  return <MyCourseView xstyle={xstyle} courses={courses.data ?? []} choice={choice} editing={editing || !choice}
    units={choice && units.isSuccess && !units.isPlaceholderData ? units.data.items.filter(unit => unit.courses.slug === choice.course) : null}
    unitsTotal={choice && units.isSuccess && !units.isPlaceholderData ? units.data.total : 0}
    unitsLoading={!!choice && (units.isPending || units.isPlaceholderData)} unitsError={!!choice && units.isError} onRetryUnits={() => void units.refetch()}
    coursesLoading={courses.isPending} coursesError={courses.isError} onRetryCourses={() => void courses.refetch()}
    progressByUnit={progressByUnit} suggested={suggested} saving={saving} error={error} onSave={save} onEdit={() => setEditing(true)} onCancel={choice ? () => setEditing(false) : undefined} />;
}

export function MyCourseView({ xstyle, courses, choice, editing, units, unitsTotal, unitsLoading, unitsError, onRetryUnits, coursesLoading, coursesError, onRetryCourses, progressByUnit, suggested, saving, error, onSave, onEdit, onCancel }: {
  xstyle?: MyCourseXStyle; courses: MyCourseOption[]; choice: StudyChoice | null; editing: boolean;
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
  const eyebrow = <p {...stylex.props(styles.eyebrow)}>
    <span aria-hidden="true" {...stylex.props(styles.marker)} />{t('myCourse.eyebrow')}
  </p>;

  if (editing) return <section aria-labelledby="my-course" {...stylex.props(styles.section, xstyle)}>
    {eyebrow}
    <h2 id="my-course" tabIndex={-1} {...stylex.props(styles.heading)}>{t('myCourse.pickTitle')}</h2>
    <p {...stylex.props(styles.intro, styles.muted)}>{t('myCourse.pickText')}</p>
    {coursesError ? <PageState compact description={t('common.error')} retry={onRetryCourses} /> : coursesLoading ? <PageState compact loading /> : <form onSubmit={submit} {...stylex.props(styles.form)}>
      <label {...stylex.props(styles.field)}>
        <span {...stylex.props(styles.fieldLabel)}>{t('myCourse.course')}</span>
        <NativeSelect value={draftCourse} required disabled={saving}
          onChange={event => { setDraftCourse(event.target.value); setDraftYear(''); }}>
          <option value="">{t('myCourse.coursePlaceholder')}</option>
          {courses.map(item => <option key={item.slug} value={item.slug}>{item.title}</option>)}
        </NativeSelect>
      </label>
      <label {...stylex.props(styles.field)}>
        <span {...stylex.props(styles.fieldLabel)}>{t('myCourse.year')}</span>
        <NativeSelect value={draftYear} disabled={saving || !draftCourse} onChange={event => setDraftYear(event.target.value)}>
          <option value="">{t('myCourse.allYears')}</option>
          {courseYears(draft?.duration_semesters).map(year => <option key={year} value={year}>{t('catalog.year', { value: year })}</option>)}
        </NativeSelect>
      </label>
      <Button type="submit" layout="contextual" disabled={saving || !draftCourse}>{t('myCourse.save')}</Button>
    </form>}
    {error && <p role="alert" {...stylex.props(styles.error)}>{error}</p>}
    <div {...stylex.props(styles.actions)}>
      {onCancel
        ? <Button type="button" onClick={onCancel} layout="contextual" variant="link">{t('common.cancel')}</Button>
        : <Button asChild layout="contextual" variant="link"><Link to="/resources">{t('myCourse.byTopic')}</Link></Button>}
      {choice && <Button type="button" disabled={saving} onClick={() => onSave(null)} layout="contextual" variant="link">{t('myCourse.clear')}</Button>}
    </div>
  </section>;

  const allHref = `/units?course=${encodeURIComponent(choice?.course ?? '')}${choice?.year ? `&year=${choice.year}` : ''}`;
  return <section aria-labelledby="my-course" {...stylex.props(styles.section, xstyle)}>
    <div {...stylex.props(styles.summary)}>
      <div {...stylex.props(styles.summaryText)}>
        {eyebrow}
        <h2 id="my-course" tabIndex={-1} {...stylex.props(styles.heading)}>
          {course ? <Link to={`/courses/${encodeURIComponent(course.slug)}`} {...stylex.props(styles.courseLink)}>
            <CourseEmblem course={course} />
            <span {...stylex.props(styles.wrap)}>{course.title}</span>
          </Link> : choice?.course}
        </h2>
        {choice?.year && <p {...stylex.props(styles.year, styles.muted)}>{t('catalog.year', { value: choice.year })}</p>}
      </div>
      <Button type="button" onClick={() => { setDraftCourse(choice?.course ?? ''); setDraftYear(choice?.year ? String(choice.year) : ''); onEdit(); }} layout="contextual" variant="link">{t('myCourse.change')}</Button>
    </div>
    {suggested && <div {...stylex.props(styles.suggestion)}>
      <h3 {...stylex.props(styles.suggestionTitle)}>{t('curricularProgress.suggestion')}</h3>
      <p {...stylex.props(styles.reason, styles.small, styles.muted)}>{suggested.unitTitle} · {t(suggested.started ? 'curricularProgress.resumeReason' : 'curricularProgress.exploreReason')}</p>
      <Link to={suggested.href} {...stylex.props(styles.suggestionLink)}>
        <span {...stylex.props(styles.wrap)}>{suggested.title}</span><ArrowRight aria-hidden="true" {...stylex.props(styles.arrow)} />
      </Link>
    </div>}
    {unitsError
      ? <PageState compact description={t('common.error')} retry={onRetryUnits} />
      : unitsLoading
      ? <PageState compact loading />
      : units?.length
        ? <ul {...stylex.props(styles.units)}>
            {units.map(unit => <li key={unit.id} {...stylex.props(styles.unit)}>
              <Link to={unitPath(choice!.course, unit.slug)} {...stylex.props(stylex.defaultMarker(), styles.unitLink)}>
                <span {...stylex.props(styles.summaryText)}>
                  <span {...stylex.props(styles.unitTitle)}>{unit.title}</span>
                  {unit.semester && <span {...stylex.props(styles.semester, styles.muted)}>{t('myCourse.semester', { value: unit.semester })}</span>}
                </span>
                <ArrowRight aria-hidden="true" {...stylex.props(styles.arrow)} />
              </Link>
              {progressByUnit?.has(unit.id) && <div {...stylex.props(styles.unitProgress)}>
                <p {...stylex.props(styles.progressLabel, styles.small, styles.muted)}>{t('curricularProgress.title')}</p>
                <SequenceProgress {...progressByUnit.get(unit.id)!}
                  label={`${unit.title} · ${t('curricularProgress.title')}`} />
              </div>}
            </li>)}
          </ul>
        : <PageState compact description={t('myCourse.noUnits')} />}
    {!!progressByUnit?.size && <p {...stylex.props(styles.footnote, styles.small, styles.muted)}>{t('ifesProgress.generalDisclaimer')}</p>}
    {unitsTotal > (units?.length ?? 0) && <p {...stylex.props(styles.allUnits)}>
      <Button asChild layout="contextual" variant="link"><Link to={allHref}>{t('myCourse.allUnits', { count: unitsTotal })}</Link></Button>
    </p>}
  </section>;
}
