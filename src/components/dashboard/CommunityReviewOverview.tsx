import { PageState } from '@/components/layout/PageState';
import { DashboardSectionHeading } from './DashboardSectionHeading';
import { BookOpenCheck, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/features/auth/useAuth';
import { useCommunityCourses } from '@/features/courses/queries/useCourses';
import { useCommunityReviewResults } from '@/features/courses/queries/useCommunityReviewResults';
import type { CommunityReviewResult } from '@/entities/course/course.types';
import { useLinkedCatalogAssets } from '@/features/courses/queries/useLinkedCatalogAssets';
import { readerPath } from '@/entities/course/lessonReader';

function ReviewRow({ result, course }: { result: CommunityReviewResult; course: { id: string; slug: string; title: string } }) {
  const { t } = useTranslation();
  const outline = useLinkedCatalogAssets(result.missed_module_ids.length ? course.id : null, 'module');
  const missed = new Set(result.missed_module_ids);
  const topics = (outline.data ?? []).flatMap((module, index) => missed.has(module.id) ? [{ title: module.title.replace(/^\d+\s*·\s*/, ''), href: readerPath(course.slug, index + 1), id: module.id }] : []);
  return <li className="space-y-3 py-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <Link className="font-semibold underline-offset-4 hover:underline" to={readerPath(course.slug, 1)}>{course.title}</Link>
      <span className="font-mono text-sm tabular-nums">{result.correct_count}/{result.question_count} · {Math.round(100 * result.correct_count / result.question_count)}%</span>
    </div>
    <progress className="h-2 w-full accent-foreground" value={result.correct_count} max={result.question_count} aria-label={course.title} />
    {result.missed_module_ids.length === 0 ? <p className="text-sm text-muted-foreground">{t('communityReviewOverview.all')}</p> : <div>
      <p className="text-sm font-medium">{t('communityReviewOverview.topics')} · {result.missed_module_ids.length}</p>
      <ul className="mt-1 space-y-1">{topics.slice(0, 3).map(topic => <li key={topic.id}><Link to={topic.href} className="inline-flex items-center gap-2 text-sm underline underline-offset-4">{topic.title}<ArrowRight size={14} aria-hidden="true" /></Link></li>)}</ul>
      {(topics.length < result.missed_module_ids.length || topics.length > 3) && <Link className="text-sm underline underline-offset-4" to={readerPath(course.slug, 1)}>{t('communityReviewOverview.open')}</Link>}
    </div>}
  </li>;
}

export function CommunityReviewOverview() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const courses = useCommunityCourses();
  const reviews = useCommunityReviewResults(user?.id ?? '');
  if (!user) return null;
  if (reviews.isError) return <PageState compact description={t('communityReviewOverview.error')} retry={() => void reviews.refetch()} />;
  const byId = new Map((courses.data ?? []).map(course => [course.id, course]));
  const visible = (reviews.data ?? []).flatMap(result => {
    const course = byId.get(result.course_id);
    return course ? [{ result, course }] : [];
  }).slice(0, 5);
  if (!visible.length) return null;
  return <section aria-labelledby="dashboard-community-reviews" className="mt-8">
    <DashboardSectionHeading id="dashboard-community-reviews" title={t('communityReviewOverview.title')} icon={BookOpenCheck} accent="mint" />
    <p className="mt-2 text-sm text-muted-foreground">{t('communityReviewOverview.intro')}</p>
    <ul className="divide-y divide-input border-b border-input">{visible.map(({ result, course }) => <ReviewRow key={course.id} result={result} course={course} />)}</ul>
  </section>;
}
