import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, BookOpenCheck } from 'lucide-react';
import { useAuth } from '@/features/auth/useAuth';
import { usePublicCourses } from '@/features/courses/queries/useCourses';
import { useCourseGuideProgress } from '@/features/courses/queries/useCourseGuideProgress';
import { readCoursePresentation } from '@/entities/course/coursePresentation';
import { SequenceProgress } from '@/components/sequence/SequenceProgress';
import type { Course } from '@/entities/course/course.types';

type GuideCourse = Pick<Course, 'code' | 'slug' | 'title' | 'institution'>;

/** Render only after the backend confirms actual tracked guides for this learner. */
function CourseGuideOverview({ course, userId }: { course: GuideCourse; userId: string }) {
  const { t } = useTranslation();
  const progress = useCourseGuideProgress(userId, course.code);
  if (!progress.isSuccess || !progress.data?.some(row => row.status !== null)) return null;
  const total = progress.data.length;
  const completed = progress.data.filter(row => row.status === 'completed').length;
  return <section aria-label={course.title} className="my-9 border border-input border-t-4 border-t-brand-mint bg-card p-4 sm:p-6">
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0 max-w-prose">
        <p className="font-mono text-xs uppercase tracking-wide text-muted-foreground">{course.institution || 'FACODI'}</p>
        <h2 className="mt-2 flex items-center gap-2 break-words text-2xl font-semibold tracking-tight">
          <BookOpenCheck className="h-6 w-6 shrink-0" aria-hidden="true" /> {t('ifesProgress.dashboardTitle')}
        </h2>
        <p className="mt-2 font-semibold">{course.title}</p>
        <p className="mt-3 text-sm text-muted-foreground">{t('ifesProgress.dashboardSummary', { completed, total })}</p>
      </div>
      <Link className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold underline underline-offset-4" to={`/courses/${encodeURIComponent(course.slug)}`}>
        {t('ifesProgress.dashboardResume')} <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    </div>
    <SequenceProgress className="mt-5" completed={completed} total={total} label={t('ifesProgress.overallProgress')} />
    <p className="mt-2 text-xs text-muted-foreground">{t('ifesProgress.generalDisclaimer')}</p>
  </section>;
}

/** Catalogue-defined annual journeys; never scan all modules or query guests. */
export function IfesProgressOverview() {
  const { user } = useAuth();
  const courses = usePublicCourses();
  if (!user || user.is_anonymous) return null;
  const eligible = (courses.data ?? []).filter(course => course.code &&
    readCoursePresentation(course.metadata).sections.includes('year_journey'));
  return <>{eligible.map(course => <CourseGuideOverview key={course.id} course={course} userId={user.id} />)}</>;
}
