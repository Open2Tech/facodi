import { useCatalogContinuity } from '@/shared/hooks/useCatalogContinuity';
import { CommunityPathways } from '@/components/course/CommunityPathways';
import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { ArrowDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SectionLink } from '@/components/layout/SectionLink';
import { useSchoolStarterRecommendations } from '@/features/sequences/useSequences';
import { SchoolPathways } from '@/components/course/SchoolPathways';
import { StaticPageSeo } from '@/components/layout/StaticPageSeo';
import { useTranslation } from 'react-i18next';
import { useCommunityCourses, usePublicCourses } from '@/features/courses/queries/useCourses';
import { CourseList } from '@/components/course/CourseList';
import { Pagination } from '@/components/course/Pagination';
import { PageState } from '@/components/layout/PageState';
import { CatalogHeader, CatalogToolbar } from '@/components/catalog/CatalogToolbar';
import { ActiveFilters } from '@/components/catalog/ActiveFilters';
import { FacetGroup } from '@/components/catalog/FacetFilters';
import { useCatalogFilterChips } from '@/components/catalog/useCatalogFilterChips';
import { LearningContext } from '@/components/learning/LearningPathGuide';
import { courseFacets, filterCourses } from '@/entities/course/course.catalog';
import { PAGE_SIZE } from '@/entities/course/course.types';
import { useCatalogParams, type CatalogParamKey } from '@/shared/hooks/useCatalogParams';

export default function Courses() {
  const { t } = useTranslation();
  const { hash } = useLocation();
  const { page, search, language, institution, degree, filter, reset } = useCatalogParams();
  const query = usePublicCourses();
  const primaryReady = query.isSuccess && !query.isError;
  const showSchool = page === 1 && !search && !language && !institution && !degree;
  const schoolRecommendations = useSchoolStarterRecommendations(showSchool && primaryReady);
  useEffect(() => {
    if (hash !== '#facodi-escola' || !showSchool) return;
    const section = document.getElementById('facodi-escola');
    const frame = requestAnimationFrame(() => {
      if (!section) return;
      // The sticky header may wrap onto two or more rows at intermediate widths.
      const header = document.querySelector<HTMLElement>('header[data-site-header]');
      if (header) section.style.scrollMarginTop = (header.getBoundingClientRect().height + 16) + 'px';
      section.scrollIntoView?.({ block: 'start' });
      section.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [hash, showSchool]);
  const showCommunity = page === 1 && !institution && !degree;
  const community = useCommunityCourses(showCommunity && primaryReady);
  const editions = (community.data ?? []).filter(item =>
    (!language || item.language === language) && (!search || item.title.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())));
  const results = useRef<HTMLDivElement>(null);
  const rememberDeparture = useCatalogContinuity(results, query.isSuccess && !query.isError);
  const filters = { search, language, institution, degree };
  const courses = query.data ?? [];
  const matching = filterCourses(courses, filters);
  const pageItems = matching.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const { institutions, degrees } = courseFacets(courses, filters);
  const degreeLabel = (value: string) => t(`course.degreeTypes.${value}`, { defaultValue: value });
  const chips = [
    ...useCatalogFilterChips({ search, language }),
    ...(institution ? [{ key: 'institution', label: t('catalog.filterInstitution'), value: institution }] : []),
    ...(degree ? [{ key: 'degree', label: t('catalog.filterDegree'), value: degreeLabel(degree) }] : []),
  ];
  const changePage = (value: number) => {
    filter('page', String(value));
    results.current?.scrollIntoView({ block: 'start' });
    results.current?.focus({ preventScroll: true });
  };
  // A facet with a single choice and nothing selected filters nothing, so it stays hidden.
  const showFacet = (options: unknown[], value: string) => options.length > 1 || Boolean(value);

  return <>
    <StaticPageSeo path="/courses" />
    <CatalogHeader title={t('catalog.title')} description={t('catalog.description')} total={chips.length ? undefined : query.data?.length}
      action={<Button asChild layout="contextual" variant="outline">
        <SectionLink hash="#course-search">{t('catalog.searchCourses')}<ArrowDown aria-hidden="true" /></SectionLink>
      </Button>} />
    <LearningContext focus="course" />
    <CatalogToolbar searchId="course-search" search={search} language={language} onFilter={filter}
      searchLabel={t('catalog.searchCourses')} searchPlaceholder={t('catalog.searchCoursesPlaceholder')} />
    {(showFacet(institutions, institution) || showFacet(degrees, degree)) && <div className="-mt-2 mb-8 grid gap-6 lg:grid-cols-2">
      {showFacet(institutions, institution) && <FacetGroup title={t('catalog.filterInstitution')} value={institution} scroll
        onChange={value => filter('institution', value)} allLabel={t('catalog.allInstitutions')}
        allCount={filterCourses(courses, { ...filters, institution: '' }).length}
        options={institutions.map(option => ({ ...option, label: option.value }))} />}
      {showFacet(degrees, degree) && <FacetGroup title={t('catalog.filterDegree')} value={degree} scroll
        onChange={value => filter('degree', value)} allLabel={t('catalog.allDegrees')}
        allCount={filterCourses(courses, { ...filters, degree: '' }).length}
        options={degrees.map(option => ({ ...option, label: degreeLabel(option.value) }))} />}
    </div>}
    <ActiveFilters count={query.data ? matching.length : undefined} filters={chips}
      onRemove={key => filter(key as CatalogParamKey, '')} onReset={reset} />
    <div ref={results} onClickCapture={rememberDeparture} tabIndex={-1} aria-label={t('catalog.courseResults')} className="scroll-mt-24 outline-none">
      {query.isPending ? <PageState loading />
        : query.error ? <PageState level="h2" title={t('common.error')} description={query.error.message} retry={() => void query.refetch()} />
        : pageItems.length ? <CourseList courses={pageItems} className={chips.length ? 'border-t-0' : undefined} />
        : chips.length || page > 1 ? <PageState level="h2" title={t('catalog.noMatches')} description={t('catalog.noMatchesText')} />
        : <PageState level="h2" title={t('catalog.empty')} description={t('catalog.emptyDescription')} />}
      {query.isSuccess && !query.isError && <Pagination page={page} total={matching.length} onChange={changePage} />}
    </div>
    {showCommunity && <CommunityPathways editions={editions} courses={matching} />}
    {showSchool && <div className="mt-6"><SchoolPathways courses={courses} catalogueReady={query.isSuccess && !query.isError}
      recommendations={schoolRecommendations.isSuccess && !schoolRecommendations.isError ? schoolRecommendations.data : []} /></div>}
  </>;
}
