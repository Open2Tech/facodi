import { useCatalogContinuity } from '@/shared/hooks/useCatalogContinuity';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, SlidersHorizontal, X } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useUnitFacets, useUnits } from '@/features/courses/queries/useCourses';
import { Pagination } from '@/components/course/Pagination';
import { LearningCardTitle, learningCardPrimaryLink } from '@/components/layout/LearningCard';
import { PageState } from '@/components/layout/PageState';
import { StaticPageSeo } from '@/components/layout/StaticPageSeo';
import { CatalogHeader } from '@/components/catalog/CatalogToolbar';
import { LearningContext } from '@/components/learning/LearningPathGuide';
import { FacetGroup } from '@/components/catalog/FacetFilters';
import { SearchInput } from '@/components/catalog/SearchInput';
import { Button } from '@/components/ui/button';
import { useCatalogParams } from '@/shared/hooks/useCatalogParams';
import { CurricularUnitLink } from '@/components/course/CurricularUnitLink';
import type { UnitSort } from '@/entities/course/course.types';
import { ectsVerificationPending } from '@/entities/course/ualgCurriculum';
import { NativeSelect } from '@/components/ui/native-select';

const DESKTOP = '(min-width: 1024px)';
const SORTS: UnitSort[] = ['curriculum', 'title', 'ects'];

function UnitFilters() {
  const { t } = useTranslation();
  const { course, year, semester, filter, update } = useCatalogParams();
  const facets = useUnitFacets();
  if (facets.isPending) return <p className="text-sm text-muted-foreground">{t('common.loading')}</p>;
  if (facets.error) return <p className="text-sm text-muted-foreground">{t('units.filtersUnavailable')}</p>;
  const { courses, years, semesters, semesterYears } = facets.data;
  const visibleSemesters = year ? semesters.filter(option => semesterYears[option.value]?.includes(year)) : semesters;
  return <div className="space-y-7">
    <FacetGroup title={t('units.filterCourse')} value={course} onChange={value => filter('course', value)}
      options={courses} />
    <FacetGroup title={t('units.filterYear')} value={year ? String(year) : ''}
      onChange={value => {
        const keep = semester && value && semesterYears[semester]?.includes(Number(value));
        update({ year: value, semester: keep ? String(semester) : '' });
      }}
      options={years.map(option => ({ value: String(option.value), label: t('catalog.year', { value: option.value }), count: option.count }))} />
    <FacetGroup title={t('units.filterSemester')} value={semester ? String(semester) : ''} onChange={value => filter('semester', value)}
      options={visibleSemesters.map(option => ({ value: String(option.value), label: t('catalog.semester', { value: option.value }), count: option.count }))} />
  </div>;
}

export default function Units() {
  const { t } = useTranslation();
  const location = useLocation();
  const params = useCatalogParams();
  const { page, search, course, year, semester, sort, filter, reset, faceted } = params;
  const query = useUnits({ page, search, language: '', course, year, semester, sort });
  const results = useRef<HTMLDivElement>(null);
  const rememberDeparture = useCatalogContinuity(results, query.isSuccess && !query.isError && !query.isPlaceholderData);
  const changePage = (value: number) => {
    filter('page', String(value));
    results.current?.scrollIntoView?.({ block: 'start' });
    results.current?.focus({ preventScroll: true });
  };
  const activeCount = [course, year, semester].filter(Boolean).length;
  const [filtersOpen, setFiltersOpen] = useState(() => typeof window === 'undefined' || !window.matchMedia || window.matchMedia(DESKTOP).matches);
  useEffect(() => {
    // The desktop sidebar has no toggle, so re-open the filters when the viewport grows.
    const media = window.matchMedia?.(DESKTOP);
    const sync = () => { if (media?.matches) setFiltersOpen(true); };
    media?.addEventListener('change', sync);
    return () => media?.removeEventListener('change', sync);
  }, []);
  return <>
    <StaticPageSeo path="/units" />
    <CatalogHeader accent="units" title={t('units.title')} description={t('units.description')} total={query.data?.total} />
    <LearningContext focus="unit" />
    <div className="mt-10 grid gap-10 border-t border-foreground pt-8 lg:grid-cols-[17rem_minmax(0,1fr)]">
      <aside aria-label={t('units.filters')} className="lg:sticky lg:top-28 lg:self-start">
        <details className="group border-b border-input pb-6 lg:border-0 lg:pb-0" open={filtersOpen} onToggle={event => setFiltersOpen(event.currentTarget.open)}>
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold lg:hidden">
            <span className="inline-flex items-center gap-2"><SlidersHorizontal className="h-4 w-4" aria-hidden="true" />{t('units.filters')}{activeCount > 0 && <span className="font-mono tabular-nums text-muted-foreground">({activeCount})</span>}</span>
            <span className="text-muted-foreground group-open:hidden">{t('units.showFilters')}</span>
            <span className="hidden text-muted-foreground group-open:inline">{t('units.hideFilters')}</span>
          </summary>
          <div className="mt-6 lg:mt-0"><UnitFilters /></div>
        </details>
        <section aria-labelledby="units-how" className="mt-10 hidden border border-foreground bg-brand-orange p-5 text-brand-ink lg:block">
          <h2 id="units-how" className="text-base font-semibold">{t('units.howTitle')}</h2>
          <p className="mt-2 text-sm leading-relaxed text-brand-ink/90">{t('units.howText')}</p>
          <Link to="/suggest" className="mt-4 inline-flex min-h-11 items-center gap-2 border border-brand-ink bg-brand-ink px-3.5 py-2 text-xs font-semibold text-ink-foreground transition-opacity hover:opacity-90">{t('suggest.nav')}<ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
        </section>
      </aside>
      <div className="min-w-0">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
          <label className="flex-1 space-y-2 text-sm font-medium"><span className="block">{t('units.search')}</span>
            <SearchInput value={search} onSearch={value => filter('search', value)} placeholder={t('units.searchPlaceholder')} />
          </label>
          <label className="space-y-2 text-sm font-medium sm:w-52"><span className="block">{t('units.sort')}</span>
            <NativeSelect value={sort} onChange={event => filter('sort', event.target.value === 'curriculum' ? '' : event.target.value)}>
              {SORTS.map(option => <option key={option} value={option}>{t(`units.sorts.${option}`)}</option>)}
            </NativeSelect>
          </label>
        </div>
        {faceted && <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          <span className="text-muted-foreground" aria-live="polite">{query.data ? t('units.matching', { count: query.data.total }) : t('common.loading')}</span>
          <Button variant="ghost" size="sm" className="h-8 px-2" onClick={reset}><X className="mr-1 h-4 w-4" />{t('units.clearFilters')}</Button>
        </div>}
        <div ref={results} onClickCapture={rememberDeparture} tabIndex={-1} aria-label={t('units.title')} className="scroll-mt-24 outline-none" aria-busy={query.isFetching || undefined}>
        {query.isPending ? <PageState loading /> : query.error ? <PageState level="h2" title={t('common.error')} description={query.error.message} retry={() => void query.refetch()} /> : <>
          {query.data.items.length ? <ol className="mt-6 divide-y divide-input border-y border-input">
            {query.data.items.map(unit => {
              return <li key={unit.id} className="group relative isolate grid min-w-0 gap-x-8 gap-y-3 px-3 py-6 -mx-3 transition-colors hover:bg-brand-orange/10 motion-reduce:transition-none sm:grid-cols-[minmax(0,1fr)_auto]">
                <div className="min-w-0">
                  <p className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs uppercase tracking-wide text-muted-foreground">
                    {unit.code && <span>{unit.code}</span>}
                    <span className="font-semibold text-foreground">{unit.courses.code || unit.courses.title}</span>
                  </p>
                  <LearningCardTitle as="h2" className="text-xl">
                    <CurricularUnitLink courseSlug={unit.courses.slug} unitSlug={unit.slug} prefetchOnFocus={false} state={{ catalogReturn: location.pathname + location.search + location.hash }} className={learningCardPrimaryLink}>{unit.title}</CurricularUnitLink>
                  </LearningCardTitle>
                </div>
                <dl className="flex min-w-0 flex-wrap items-start gap-2 text-sm [overflow-wrap:anywhere] sm:max-w-56 sm:justify-end">
                  {unit.year != null && <div className="border border-input bg-card px-3 py-1"><dt className="sr-only">{t('course.yearLabel')}</dt><dd>{t('catalog.year', { value: unit.year })}</dd></div>}
                  {unit.semester != null && <div className="border border-input bg-card px-3 py-1"><dt className="sr-only">{t('course.semesterLabel')}</dt><dd>{t('catalog.semester', { value: unit.semester })}</dd></div>}
                  {ectsVerificationPending(unit.metadata)
                    ? <div className="border border-input px-3 py-1 text-muted-foreground"><dt className="sr-only">{t('course.ects')}</dt><dd>{t('ualgCurriculum.ectsPending')}</dd></div>
                    : unit.ects != null && <div className="border border-foreground/30 bg-brand-orange px-3 py-1 font-semibold text-brand-ink"><dt className="sr-only">{t('course.ects')}</dt><dd className="font-mono tabular-nums">{unit.ects} ECTS</dd></div>}
                </dl>
              </li>;
            })}
          </ol> : <>
            <PageState level="h2" title={t('units.empty')} description={t(faceted || page > 1 ? 'units.noResults' : 'units.emptyDescription')} />
            {/* Unit search only matches titles and codes; the topic usually lives in the videos and resources. */}
            {search.trim() && <Link to={`/resources?search=${encodeURIComponent(search.trim())}`} className="-mt-4 inline-flex min-h-11 items-center gap-2 font-semibold underline underline-offset-4 hover:text-foreground">
              {t('units.searchLibrary', { term: search.trim() })}<ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>}
          </>}
          {!query.isPlaceholderData && <Pagination page={page} total={query.data.total} onChange={changePage} />}
        </>}
        </div>
        <section aria-labelledby="units-contribute" className="mt-12 flex flex-col gap-6 border border-foreground bg-brand-orange px-6 py-8 text-brand-ink sm:flex-row sm:items-end sm:justify-between lg:hidden">
          <div><h2 id="units-contribute" className="text-2xl font-semibold tracking-[-0.02em]">{t('units.howTitle')}</h2>
            <p className="mt-2 max-w-prose text-sm leading-relaxed text-brand-ink/90">{t('units.howText')}</p></div>
          <Link to="/suggest" className="inline-flex min-h-11 shrink-0 items-center gap-2 border border-brand-ink bg-brand-ink px-4 py-2 text-sm font-semibold text-ink-foreground">{t('suggest.nav')}<ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
        </section>
      </div>
    </div>
  </>;
}
