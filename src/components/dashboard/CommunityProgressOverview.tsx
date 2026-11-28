import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useCommunityCourses } from '@/features/courses/queries/useCourses';
import { useCommunityProgressOverview } from '@/features/courses/queries/useCommunityProgressOverview';
import { readerPath } from '@/entities/course/lessonReader';
import { SequenceProgress } from '@/components/sequence/SequenceProgress';

/** Recent unfinished community pathways, without duplicating the sequence dashboard. */
export function CommunityProgressOverview() {
  const { t } = useTranslation();
  const courses = useCommunityCourses();
  const progress = useCommunityProgressOverview((courses.data ?? []).map(course => course.id));
  const recent = (courses.data ?? []).flatMap(course => {
    const summary = progress.data?.get(course.id);
    return summary?.nextLesson ? [{ course, summary, nextLesson: summary.nextLesson }] : [];
  }).sort((a, b) => b.summary.updatedAt.localeCompare(a.summary.updatedAt)).slice(0, 4);
  if (!recent.length) return null;
  return <section aria-labelledby="dashboard-community-progress" className="mt-8">
    <div className="flex items-center justify-between gap-3 border-b border-foreground pb-3">
      <h2 id="dashboard-community-progress" className="text-xl font-semibold">{t('reader.communityPathways')}</h2>
      <Link to="/courses#community-pathways-heading" className="text-sm font-semibold underline underline-offset-4">{t('nav.courses')}</Link>
    </div>
    <ul className="divide-y divide-input border-b border-input">
      {recent.map(({ course, summary, nextLesson }) => <li key={course.id}>
        <Link to={readerPath(course.slug, nextLesson)} className="group grid items-center gap-3 py-4 hover:bg-muted sm:grid-cols-[minmax(0,1fr)_minmax(10rem,16rem)_auto] sm:px-3">
          <span className="min-w-0 font-semibold group-hover:underline">{course.title}</span>
          <SequenceProgress completed={summary.completed} total={summary.total} label={t('sequences.progressLabel', { title: course.title })} />
          <ArrowRight size={18} aria-hidden="true" className="hidden sm:block" />
        </Link>
      </li>)}
    </ul>
  </section>;
}
