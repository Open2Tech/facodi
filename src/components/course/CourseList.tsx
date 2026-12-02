import { CourseEmblem } from '@/components/course/CourseEmblem';
import { ArrowUpRight } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { Course } from '@/entities/course/course.types';
import { cn } from '@/lib/utils';
import { LearningCardTitle, learningCardPrimaryLink, learningCardSecondaryControl } from '@/components/layout/LearningCard';

export function CourseList({ courses, headingLevel = 'h2', className }: { courses: (Course & { unit_count?: number })[]; headingLevel?: 'h2' | 'h3'; className?: string }) {
  const { t } = useTranslation();
  const location = useLocation();
  const state = location.pathname === '/courses' ? { catalogReturn: location.pathname + location.search + location.hash } : undefined;
  return <div className={cn('divide-y divide-input border-y border-input', className)}>
    {courses.map(course => <article key={course.id} className="group relative isolate grid min-w-0 gap-4 px-3 py-7 -mx-3 transition-colors hover:bg-primary/10 motion-reduce:transition-none sm:grid-cols-[3rem_minmax(0,1fr)_auto] sm:gap-x-6 sm:items-start">
      <CourseEmblem course={course} />
      <div className="min-w-0">
        <p className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 font-mono text-xs uppercase text-muted-foreground">
          {course.code && <span className="font-semibold text-foreground">{course.code}</span>}
          {course.degree_type && <span>{t(`course.degreeTypes.${course.degree_type}`, { defaultValue: course.degree_type })}</span>}
          {course.ects_total != null && <span className="tabular-nums">{course.ects_total} ECTS</span>}
          {course.unit_count != null && course.unit_count > 0 && <span className="border border-foreground/30 bg-brand-orange px-2 py-0.5 font-semibold text-brand-ink tabular-nums">{t('catalog.unitCount', { count: course.unit_count })}</span>}
          {course.language && <span lang={course.language}>{course.language}</span>}
        </p>
        <LearningCardTitle as={headingLevel} className="text-xl sm:text-2xl"><Link className={learningCardPrimaryLink} to={`/courses/${encodeURIComponent(course.slug)}`} state={state}>{course.title}</Link></LearningCardTitle>
        {course.summary && course.summary.trim() !== course.title.trim() && <p className="mt-3 max-w-prose text-muted-foreground">{course.summary}</p>}
        {course.institution && <p className="mt-3 text-sm font-medium">{[course.institution, course.school].filter(Boolean).join(' · ')}</p>}
        <Link to={`/units?course=${encodeURIComponent(course.slug)}`} className={cn('mt-3 inline-flex min-h-11 items-center text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground', learningCardSecondaryControl)}>{t('course.browseUnits')}</Link>
      </div>
      <span aria-hidden="true" className="pointer-events-none inline-flex min-h-11 items-center gap-2 self-start justify-self-start border border-foreground bg-card px-3.5 py-2 text-sm font-semibold transition-colors group-hover:bg-primary group-hover:text-brand-ink motion-reduce:transition-none">{t('catalog.open')}<ArrowUpRight className="h-4 w-4 shrink-0" /></span>
    </article>)}
  </div>;
}
