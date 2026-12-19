import { useState } from 'react';
import { ArrowUpRight, BookOpen } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { SCHOOL_STARTER_GROUPS, type SchoolStarterRecommendation } from '@/entities/sequence/sequence';

export function SchoolYearSuggestions({ country, recommendations }: {
  country: 'PT' | 'BR';
  recommendations: SchoolStarterRecommendation[];
}) {
  const { t } = useTranslation();
  const suggestions = recommendations
    .filter((item): item is SchoolStarterRecommendation & { schoolYear: number } =>
      item.country === country && item.schoolYear !== null && item.itemCount > 0)
    .sort((a, b) => a.schoolYear - b.schoolYear);
  if (!suggestions.length) return null;
  return <div className="mt-3">
    <p className="text-xs font-medium text-muted-foreground">{t('schoolPathways.starter.yearSuggestion')}</p>
    <ul className="mt-2 flex flex-wrap gap-2">
      {suggestions.map(item => <li key={item.schoolYear}><Link
        to={'/sequences/' + encodeURIComponent(item.slug)}
        aria-label={t('schoolPathways.starter.yearLink', { year: item.schoolYear, title: item.title })}
        title={item.title}
        className="inline-flex min-h-11 items-center gap-1 border border-input px-3 text-sm font-semibold hover:border-foreground hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">
        {t('schoolPathways.starter.yearLabel', { year: item.schoolYear })}<ArrowUpRight className="size-3.5" aria-hidden="true" />
      </Link></li>)}
    </ul>
  </div>;
}

export function SchoolStarterResources({ recommendations }: { recommendations: SchoolStarterRecommendation[] }) {
  const { t } = useTranslation();
  const [selected, setSelected] = useState<string>('math');
  const groups = SCHOOL_STARTER_GROUPS.map(key => {
    const items = new Map(recommendations
      .filter(item => item.groupKey === key && item.itemCount > 0)
      .sort((a, b) => a.position - b.position)
      .map(item => [item.id, item]));
    return { key, items: [...items.values()] };
  }).filter(group => group.items.length > 0);
  if (!groups.length) return null;
  const active = groups.find(group => group.key === selected) ?? groups[0];
  return <section aria-labelledby="school-starter-title" className="mt-5 border border-input bg-card p-4 sm:p-5">
    <h3 id="school-starter-title" className="flex items-center gap-2 font-semibold"><BookOpen className="size-5 shrink-0" aria-hidden="true" />{t('schoolPathways.starter.title')}</h3>
    <p className="mt-2 max-w-prose text-sm text-muted-foreground">{t('schoolPathways.starter.description')}</p>
    <div role="group" aria-label={t('schoolPathways.starter.chooseArea')} className="mt-4 flex flex-wrap gap-2">
      {groups.map(group => <button key={group.key} type="button" aria-pressed={group.key === active.key}
        aria-controls="school-starter-sequences" onClick={() => setSelected(group.key)}
        className={`min-h-11 border px-3 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring ${group.key === active.key ? 'border-foreground bg-brand-mint text-brand-ink' : 'border-input hover:bg-muted'}`}>
        {t('schoolPathways.starter.groups.' + group.key)} <span className="ml-1 font-mono text-xs">({group.items.length})</span>
      </button>)}
    </div>
    <ul id="school-starter-sequences" aria-label={t('schoolPathways.starter.groups.' + active.key)} className="mt-3 divide-y border border-input">
      {active.items.map(item => <li key={item.slug}><Link className="flex min-h-11 items-center gap-2 px-3 py-3 text-sm underline underline-offset-4 hover:text-foreground" to={'/sequences/' + encodeURIComponent(item.slug)}>
        <span className="min-w-0 break-words">{item.title}</span><ArrowUpRight className="ml-auto size-4 shrink-0" aria-hidden="true" />
      </Link></li>)}
    </ul>
    <Link to="/sequences" className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-semibold underline underline-offset-4">{t('schoolPathways.starter.more')}<ArrowUpRight className="size-4" aria-hidden="true" /></Link>
  </section>;
}
