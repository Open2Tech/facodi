import { ArrowLeft, ArrowRight, ArrowUpRight, Calculator, ClipboardCheck, Factory, Languages, Route, Users } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';
import { readerEditions, readerPath } from '@/entities/course/lessonReader';
import { useCommunityProgressOverview } from '@/features/courses/queries/useCommunityProgressOverview';
import type { LearningObject, PublicCourse } from '@/entities/course/course.types';

type Edition = Pick<LearningObject, 'id' | 'slug' | 'title' | 'language' | 'description' | 'metadata' | 'tags'> & { courseSlug?: string };

/** A community pathway can also be an ordinary course; it retains its canonical route. */
export function isCommunityPathwayCourse(course: Pick<PublicCourse, 'metadata'>): boolean {
  const metadata = course.metadata;
  return !!metadata && typeof metadata === 'object' && !Array.isArray(metadata) && metadata.community_pathway === true;
}

function editionRoute(edition: Edition, nextLesson?: number | null): string {
  if (edition.courseSlug) return `/courses/${encodeURIComponent(edition.courseSlug)}`;
  return nextLesson ? readerPath(edition.slug, nextLesson) : `/resources/${encodeURIComponent(edition.slug)}`;
}
const baseLanguage = (value: string) => value.toLowerCase().split('-')[0];

function pathwayVisual(edition: Edition) {
  const text = [edition.title, ...(edition.tags ?? [])].join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (edition.courseSlug) return { Icon: Languages, accent: 'bg-brand-cyan/15 text-brand-cyan' };
  if (/account|contab|comptab/.test(text)) return { Icon: Calculator, accent: 'bg-brand-pink/15 text-brand-pink' };
  if (/manufactur|fabric|mrp|produc/.test(text)) return { Icon: Factory, accent: 'bg-brand-cyan/15 text-brand-cyan' };
  if (/quality|qualidade|qualite|calidad/.test(text)) return { Icon: ClipboardCheck, accent: 'bg-brand-mint/15 text-brand-mint' };
  return { Icon: Route, accent: 'bg-primary/15 text-foreground' };
}

export function CommunityPathways({ editions, courses = [] }: { editions: Edition[]; courses?: PublicCourse[] }) {
  const canonicalCourses: Edition[] = courses.filter(isCommunityPathwayCourse).map(course => ({
    id: course.learning_object_id ?? course.id,
    slug: course.slug,
    courseSlug: course.slug,
    title: course.title,
    language: course.language ?? 'pt',
    description: course.summary,
    metadata: course.metadata,
    tags: [],
  }));
  const { t, i18n } = useTranslation();
  const { hash } = useLocation();
  const preferredLanguage = baseLanguage(i18n.resolvedLanguage ?? i18n.language ?? 'pt');
  const progress = useCommunityProgressOverview(editions.map(edition => edition.id));
  const groups = new Map<string, Edition[]>();
  for (const edition of [...editions, ...canonicalCourses]) {
    // Only explicit edition relationships identify translations of the same course.
    const slugs = Object.values(readerEditions(edition.metadata) ?? {});
    const key = edition.courseSlug ? `course:${edition.courseSlug}` : [...new Set([edition.slug, ...slugs])].sort().join('|');
    const group = groups.get(key) ?? [];
    group.push(edition);
    groups.set(key, group);
  }
  const viewport = useRef<HTMLUListElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const handledAnchor = useRef(false);
  const [navigation, setNavigation] = useState({ previous: false, next: false });
  const count = groups.size;

  useEffect(() => {
    const element = viewport.current;
    if (!element) return;
    const update = () => {
      const previous = element.scrollLeft > 1;
      const next = element.scrollLeft + element.clientWidth < element.scrollWidth - 1;
      setNavigation(current => current.previous === previous && current.next === next ? current : { previous, next });
    };
    update();
    element.addEventListener('scroll', update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => {
      element.removeEventListener('scroll', update);
      observer.disconnect();
    };
  }, [count]);

  useEffect(() => {
    if (hash !== '#community-pathways-heading') {
      handledAnchor.current = false;
      return;
    }
    if (!count || handledAnchor.current) return;
    const frame = requestAnimationFrame(() => {
      const target = heading.current;
      if (!target) return;
      target.scrollIntoView({ block: 'start' });
      target.focus({ preventScroll: true });
      handledAnchor.current = true;
    });
    return () => cancelAnimationFrame(frame);
  }, [count, hash]);

  const move = (direction: number) => {
    const element = viewport.current;
    if (element) element.scrollBy({ left: direction * element.clientWidth });
  };

  if (!count) return null;
  return (
    <section aria-labelledby="community-pathways-heading" className="mb-6 min-w-0 border-y border-input py-3 sm:py-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <h2 id="community-pathways-heading" ref={heading} tabIndex={-1}
            className="flex scroll-mt-28 items-center gap-2 text-base font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring sm:text-lg">
            <Users className="h-5 w-5 shrink-0" aria-hidden="true" />
            {t('reader.communityPathways')}
          </h2>
          <span className="font-mono text-xs tabular-nums text-muted-foreground">{t('catalog.count', { count })}</span>
        </div>
        {(navigation.previous || navigation.next) && <div className="flex items-center gap-1">
          <button type="button" aria-label={t('catalog.previous')} aria-controls="community-pathways-track"
            disabled={!navigation.previous} onClick={() => move(-1)}
            className="inline-flex h-11 w-11 items-center justify-center border border-input bg-background transition-colors hover:border-foreground hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-30 disabled:hover:bg-background">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button type="button" aria-label={t('catalog.next')} aria-controls="community-pathways-track"
            disabled={!navigation.next} onClick={() => move(1)}
            className="inline-flex h-11 w-11 items-center justify-center border border-input bg-background transition-colors hover:border-foreground hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-30 disabled:hover:bg-background">
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>}
      </div>
      <ul id="community-pathways-track" ref={viewport} aria-label={t('reader.communityPathways')}
        className="grid min-w-0 grid-flow-col auto-cols-[85%] snap-x snap-mandatory gap-3 overflow-x-auto pb-2 [scrollbar-width:thin] motion-safe:scroll-smooth sm:auto-cols-[calc((100%_-_0.75rem)/2)] lg:auto-cols-[calc((100%_-_1.5rem)/3)]">
        {[...groups.entries()].map(([key, group]) => {
          const ordered = [...group].sort((a, b) => a.language.localeCompare(b.language));
          const edition = ordered.find(item => baseLanguage(item.language) === preferredLanguage) ?? ordered[0];
          const { Icon, accent } = pathwayVisual(edition);
          const summary = progress.data?.get(edition.id);
          const route = editionRoute(edition, summary?.nextLesson);
          return (
            <li key={key} className="flex min-w-0 snap-start flex-col justify-between gap-2 border border-input bg-card p-3 transition-colors hover:border-foreground">
              <h3 lang={edition.language} className="text-sm font-semibold leading-snug">
                <Link to={route} aria-label={summary?.nextLesson ? t('sequences.continue', { title: edition.title }) : `${t('reader.startPathway')}: ${edition.title}`}
                  className="group flex min-h-11 items-start gap-3 underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">
                  <span className={`flex h-10 w-10 shrink-0 items-center justify-center ${accent}`}>
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1 self-center break-words">{edition.title}</span>
                  <ArrowUpRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground group-hover:text-foreground" aria-hidden="true" />
                </Link>
              </h3>
              <div className="flex flex-wrap items-center gap-1 pl-[3.25rem]">
                {ordered.map(item => item.id === edition.id
                  ? <span key={item.id} lang={item.language} className="inline-flex min-h-8 items-center border border-input bg-muted px-2 font-mono text-xs font-semibold">{item.language.toUpperCase()}</span>
                  : <Link key={item.id} to={editionRoute(item, progress.data?.get(item.id)?.nextLesson)}
                    lang={item.language} aria-label={`${t('reader.editions')}: ${item.language.toUpperCase()} — ${item.title}`}
                    className="inline-flex min-h-8 items-center border border-transparent px-2 font-mono text-xs text-muted-foreground underline-offset-4 hover:border-input hover:text-foreground hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">
                    {item.language.toUpperCase()}
                  </Link>)}
              </div>
              {summary && <div className="flex items-center gap-2 pl-[3.25rem]">
                <progress value={summary.completed} max={summary.total} aria-label={t('sequences.progressLabel', { title: edition.title })} className="h-1.5 min-w-0 flex-1 accent-foreground" />
                <span className="shrink-0 font-mono text-[11px] tabular-nums text-muted-foreground" title={t('sequences.progressCount', { completed: summary.completed, total: summary.total })}>{summary.completed}/{summary.total}</span>
              </div>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
