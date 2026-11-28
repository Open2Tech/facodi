import { BookOpenCheck, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/features/auth/useAuth';
import { useCommunityCourses } from '@/features/courses/queries/useCourses';
import { useCommunityReviewResults, type CommunityReviewResult } from '@/features/courses/queries/useCommunityReviewResults';
import { useLinkedCatalogAssets } from '@/features/courses/queries/useLinkedCatalogAssets';
import { readerPath } from '@/entities/course/lessonReader';

const copy = {
  pt: { title: 'Revisões dos caminhos comunitários', intro: 'Último resultado por edição · respostas certas à primeira tentativa.', topics: 'Temas a rever', all: 'Todos os temas corretos à primeira tentativa.', open: 'Abrir percurso', error: 'Não foi possível carregar as revisões.', retry: 'Tentar novamente' },
  en: { title: 'Community pathway reviews', intro: 'Latest result per edition · correct answers on the first attempt.', topics: 'Topics to revisit', all: 'All topics correct on the first attempt.', open: 'Open pathway', error: 'Could not load reviews.', retry: 'Try again' },
};

function ReviewRow({ result, course, language }: { result: CommunityReviewResult; course: { id: string; slug: string; title: string }; language: 'pt' | 'en' }) {
  const t = copy[language];
  const outline = useLinkedCatalogAssets(result.missed_module_ids.length ? course.id : null, 'module');
  const missed = new Set(result.missed_module_ids);
  const topics = (outline.data ?? []).flatMap((module, index) => missed.has(module.id) ? [{ title: module.title.replace(/^\d+\s*·\s*/, ''), href: readerPath(course.slug, index + 1), id: module.id }] : []);
  return <li className="space-y-3 py-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <Link className="font-semibold underline-offset-4 hover:underline" to={readerPath(course.slug, 1)}>{course.title}</Link>
      <span className="font-mono text-sm tabular-nums">{result.correct_count}/{result.question_count} · {Math.round(100 * result.correct_count / result.question_count)}%</span>
    </div>
    <progress className="h-2 w-full accent-foreground" value={result.correct_count} max={result.question_count} aria-label={course.title} />
    {result.missed_module_ids.length === 0 ? <p className="text-sm text-muted-foreground">{t.all}</p> : <div>
      <p className="text-sm font-medium">{t.topics} · {result.missed_module_ids.length}</p>
      <ul className="mt-1 space-y-1">{topics.slice(0, 3).map(topic => <li key={topic.id}><Link to={topic.href} className="inline-flex items-center gap-2 text-sm underline underline-offset-4">{topic.title}<ArrowRight size={14} aria-hidden="true" /></Link></li>)}</ul>
      {(topics.length < result.missed_module_ids.length || topics.length > 3) && <Link className="text-sm underline underline-offset-4" to={readerPath(course.slug, 1)}>{t.open}</Link>}
    </div>}
  </li>;
}

export function CommunityReviewOverview() {
  const { user } = useAuth();
  const { i18n } = useTranslation();
  const language = (i18n.resolvedLanguage ?? i18n.language ?? 'pt').startsWith('pt') ? 'pt' : 'en';
  const t = copy[language];
  const courses = useCommunityCourses();
  const reviews = useCommunityReviewResults(user?.id ?? '');
  if (!user) return null;
  if (reviews.isError) return <p role="alert" className="mt-4 text-sm">{t.error} <button type="button" className="underline" onClick={() => void reviews.refetch()}>{t.retry}</button></p>;
  const byId = new Map((courses.data ?? []).map(course => [course.id, course]));
  const visible = (reviews.data ?? []).flatMap(result => {
    const course = byId.get(result.course_id);
    return course ? [{ result, course }] : [];
  }).slice(0, 5);
  if (!visible.length) return null;
  return <section aria-labelledby="dashboard-community-reviews" className="mt-8">
    <h2 id="dashboard-community-reviews" className="flex items-center gap-2 border-b border-foreground pb-3 text-xl font-semibold"><BookOpenCheck size={20} aria-hidden="true" />{t.title}</h2>
    <p className="mt-2 text-sm text-muted-foreground">{t.intro}</p>
    <ul className="divide-y divide-input border-b border-input">{visible.map(({ result, course }) => <ReviewRow key={course.id} result={result} course={course} language={language} />)}</ul>
  </section>;
}
