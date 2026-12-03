import { DashboardSectionHeading } from '@/components/dashboard/DashboardSectionHeading';
import { ArrowRight, BookOpen } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useCommunityCourses } from '@/features/courses/queries/useCourses';
import { useCommunityProgressOverview } from '@/features/courses/queries/useCommunityProgressOverview';
import { readerEditions, readerPath } from '@/entities/course/lessonReader';
import { learningRowFocus, LearningCardTitle } from '@/components/layout/LearningCard';
import { cn } from '@/lib/utils';
import { SequenceProgress } from '@/components/sequence/SequenceProgress';

/** Recent unfinished community pathways, without duplicating the sequence dashboard. */
export function CommunityProgressOverview() {
  const { t, i18n } = useTranslation();
  const courses = useCommunityCourses();
  const progress = useCommunityProgressOverview((courses.data ?? []).map(course => course.id));
  const recent = (courses.data ?? []).flatMap(course => {
    const summary = progress.data?.get(course.id);
    return summary?.nextLesson ? [{ course, summary, nextLesson: summary.nextLesson }] : [];
  });
  const preferred = (i18n.resolvedLanguage ?? i18n.language ?? 'pt').split('-')[0];
  // Shared progress must not create two dashboard cards for the same translated pathway.
  const grouped = new Map<string, typeof recent[number]>();
  for (const item of recent) {
    const key = [...new Set([item.course.slug, ...Object.values(readerEditions(item.course.metadata) ?? {})])].sort().join('|');
    const previous = grouped.get(key);
    if (!previous || (item.course.language === preferred && previous.course.language !== preferred) || (item.course.language !== preferred && previous.course.language !== preferred && item.summary.updatedAt > previous.summary.updatedAt)) grouped.set(key, item);
  }
  const visible = [...grouped.values()].sort((a, b) => b.summary.updatedAt.localeCompare(a.summary.updatedAt)).slice(0, 4);
  if (!visible.length) return null;
  return <section aria-labelledby="dashboard-community-progress" className="mt-8">
    <DashboardSectionHeading id="dashboard-community-progress" title={t('reader.communityPathways')} icon={BookOpen} accent="cyan" aside={<><Link to="/courses#community-pathways-heading" className="text-sm font-semibold underline underline-offset-4">{t('nav.courses')}</Link></>} />
    <ul className="divide-y divide-input border-b border-input">
      {visible.map(({ course, summary, nextLesson }) => <li key={course.id}>
        <Link to={readerPath(course.slug, nextLesson)} className={cn('group grid min-w-0 items-center gap-3 py-4 hover:bg-muted md:grid-cols-[minmax(0,1fr)_minmax(0,16rem)_auto] sm:px-3', learningRowFocus)}>
          <LearningCardTitle className="min-w-0 [overflow-wrap:anywhere]">{course.title}</LearningCardTitle>
          <SequenceProgress completed={summary.completed} total={summary.total} label={t('sequences.progressLabel', { title: course.title })} />
          <ArrowRight size={18} aria-hidden="true" className="hidden sm:block" />
        </Link>
      </li>)}
    </ul>
  </section>;
}
