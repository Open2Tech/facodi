import { ArrowUpRight, BookOpen, Calculator, ClipboardCheck, Factory, Route, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { readerEditions } from '@/entities/course/lessonReader';
import type { LearningObject } from '@/entities/course/course.types';

type Edition = Pick<LearningObject, 'id' | 'slug' | 'title' | 'language' | 'description' | 'metadata' | 'tags'>;
const baseLanguage = (value: string) => value.toLowerCase().split('-')[0];

function pathwayVisual(edition: Edition) {
  const text = [edition.title, ...(edition.tags ?? [])].join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (/account|contab|comptab/.test(text)) return { Icon: Calculator, accent: 'bg-brand-pink text-brand-ink' };
  if (/manufactur|fabric|mrp|produc/.test(text)) return { Icon: Factory, accent: 'bg-brand-cyan text-brand-ink' };
  if (/quality|qualidade|qualite|calidad/.test(text)) return { Icon: ClipboardCheck, accent: 'bg-brand-mint text-brand-ink' };
  return { Icon: Route, accent: 'bg-primary text-primary-foreground' };
}

export function CommunityPathways({ editions }: { editions: Edition[] }) {
  const { t, i18n } = useTranslation();
  const preferredLanguage = baseLanguage(i18n.resolvedLanguage ?? i18n.language ?? 'pt');
  const groups = new Map<string, Edition[]>();
  for (const edition of editions) {
    // Only explicit edition relationships identify translations of the same course.
    const slugs = Object.values(readerEditions(edition.metadata) ?? {});
    const key = [...new Set([edition.slug, ...slugs])].sort().join('|');
    const group = groups.get(key) ?? [];
    group.push(edition);
    groups.set(key, group);
  }
  if (!groups.size) return null;
  return (
    <section aria-labelledby="community-pathways-heading" className="mb-8 border border-input bg-card">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-input bg-primary/5 p-5 sm:p-6">
        <div className="flex min-w-0 items-start gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center bg-primary text-primary-foreground">
            <Users className="h-6 w-6" aria-hidden="true" />
          </span>
          <div>
            <p className="mb-1 font-mono text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t('reader.communityKicker')}</p>
            <h2 id="community-pathways-heading" className="text-2xl font-bold tracking-tight sm:text-3xl">{t('reader.communityPathways')}</h2>
            <p className="mt-1 max-w-xl text-sm text-muted-foreground">{t('reader.communityDescription')}</p>
          </div>
        </div>
        <span className="border border-input bg-background px-3 py-1.5 font-mono text-xs font-semibold tabular-nums">{t('catalog.count', { count: groups.size })}</span>
      </div>
      <ul className="grid gap-4 p-4 sm:grid-cols-2 sm:p-6 xl:grid-cols-3">
        {[...groups.entries()].map(([key, group]) => {
          const ordered = [...group].sort((a, b) => a.language.localeCompare(b.language));
          const edition = ordered.find(item => baseLanguage(item.language) === preferredLanguage) ?? ordered[0];
          const { Icon, accent } = pathwayVisual(edition);
          const description = edition.description?.trim();
          const route = `/resources/${encodeURIComponent(edition.slug)}`;
          return (
            <li key={key} className="flex min-w-0 flex-col border border-input bg-background transition-colors hover:border-foreground">
              <div className={`relative flex min-h-24 items-center justify-between overflow-hidden px-5 py-4 ${accent}`}>
                <Icon className="h-12 w-12 stroke-[1.5]" aria-hidden="true" />
                <div className="pointer-events-none absolute -right-5 -top-10 h-40 w-40 rotate-12 border-[20px] border-current opacity-10" aria-hidden="true" />
                <BookOpen className="relative h-5 w-5" aria-hidden="true" />
              </div>
              <div className="flex flex-1 flex-col gap-3 p-4">
                <h3 className="text-lg font-bold leading-snug" lang={edition.language}>
                  <Link className="underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring" to={route}>{edition.title}</Link>
                </h3>
                {description && description !== edition.title.trim() && <p lang={edition.language} className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">{description}</p>}
                <div className="mt-auto flex flex-wrap items-center gap-2 pt-2">
                  <span className="text-xs text-muted-foreground">{t('common.language')}:</span>
                  {ordered.map(item => <Link key={item.id} to={`/resources/${encodeURIComponent(item.slug)}`}
                    lang={item.language} aria-label={`${t('reader.editions')}: ${item.language.toUpperCase()} — ${item.title}`}
                    className={`inline-flex min-h-11 items-center border px-2.5 font-mono text-xs font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${item.id === edition.id ? 'border-foreground bg-muted text-foreground' : 'border-input hover:border-foreground hover:bg-muted'}`}>
                    {item.language.toUpperCase()}
                  </Link>)}
                </div>
                <Link to={route} aria-label={`${t('reader.startPathway')}: ${edition.title}`}
                  className="flex min-h-11 items-center justify-between gap-2 border border-foreground bg-card px-3 py-2 text-sm font-semibold transition-colors hover:bg-primary hover:text-primary-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                  {t('reader.startPathway')}<ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </Link>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
