import { ArrowUpRight, GraduationCap } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { SchoolPilotNotice } from './SchoolPilotNotice';
import { SchoolStarterResources, SchoolYearSuggestions } from './SchoolStarterResources';
import type { SchoolStarterRecommendation } from '@/entities/sequence/sequence';
import type { PublicCourse } from '@/entities/course/course.types';

const countries = ['PT', 'BR'] as const;
type SchoolCourse = Pick<PublicCourse, 'slug' | 'school' | 'metadata' | 'published' | 'status' | 'unit_count'>;

// Only public catalogue data can enable a course link; the initiative announcement
// never fetches editorial drafts or assumes that a course has been published.
export function SchoolPathways({ courses, compact = false, catalogueReady, recommendations = [] }: {
  courses: SchoolCourse[]; compact?: boolean; catalogueReady: boolean; recommendations?: SchoolStarterRecommendation[];
}) {
  const { t } = useTranslation();
  const id = compact ? 'school-preview' : 'facodi-escola';
  return <section id={id} tabIndex={-1} aria-labelledby={id + '-title'}
    className="scroll-mt-24 min-[800px]:max-xl:scroll-mt-56 border-y border-input py-5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 id={id + '-title'} className="flex items-center gap-2 text-xl font-semibold"><GraduationCap className="size-5 shrink-0" aria-hidden="true" />{t('schoolPathways.title')}</h2>
        <p className="mt-1 max-w-prose text-sm text-muted-foreground">{t('schoolPathways.description')}</p>
      </div>
      {compact && <Link to="/courses#facodi-escola" className="inline-flex min-h-11 items-center gap-2 border border-foreground bg-primary px-3 text-sm font-semibold text-brand-ink hover:brightness-95">{t('schoolPathways.explore')}<ArrowUpRight className="size-4" aria-hidden="true" /></Link>}
    </div>
    <ul className="mt-4 grid gap-3 sm:grid-cols-2">
      {countries.map(country => {
        const course = catalogueReady ? courses.find(item => item.school === 'FACODI Escola' && item.published && item.status === 'active' && item.unit_count > 0 && item.metadata != null && typeof item.metadata === 'object' && !Array.isArray(item.metadata) && item.metadata.country === country) : undefined;
        return <li key={country} className="flex min-w-0 items-start gap-3 border border-input bg-card p-4">
          <span className={`grid size-10 shrink-0 place-items-center border border-foreground font-mono text-sm font-semibold text-brand-ink ${country === 'PT' ? 'bg-brand-cyan' : 'bg-brand-mint'}`} aria-hidden="true">{country}</span>
          <div className="min-w-0">
            <h3 className="font-semibold">{t(`schoolPathways.countries.${country}.title`)}</h3>
            <p className="text-sm text-muted-foreground">{t(`schoolPathways.countries.${country}.years`)}</p>
            {course ? <Link to={`/courses/${encodeURIComponent(course.slug)}`} className="mt-2 inline-flex min-h-11 items-center gap-1 text-sm font-semibold underline underline-offset-4">{t('schoolPathways.open', { country: t(`schoolPathways.countries.${country}.name`) })}<ArrowUpRight className="size-4" aria-hidden="true" /></Link>
              : <p className="mt-2 text-sm text-muted-foreground">{t(catalogueReady ? 'schoolPathways.preparing' : 'schoolPathways.unconfirmed')}</p>}
            {course && <SchoolPilotNotice course={course} compact />}
            {!compact && !course && <SchoolYearSuggestions country={country} recommendations={recommendations} />}
          </div>
        </li>;
      })}
    </ul>
    {!compact && <SchoolStarterResources recommendations={recommendations} />}
    <p className="mt-3 text-xs text-muted-foreground">{t('schoolPathways.note')}</p>
  </section>;
}
