import { useCatalogContinuity } from '@/shared/hooks/useCatalogContinuity';
import { CampusDiscovery } from '@/components/discoveries/CampusDiscovery';
import { StaticPageSeo } from '@/components/layout/StaticPageSeo';
import { useRef } from 'react';
import * as stylex from '@stylexjs/stylex';
import { spacing } from '@/shared/design/constants.stylex';
import { Link } from 'react-router-dom';
import { ArrowDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SectionLink } from '@/components/layout/SectionLink';
import { useTranslation } from 'react-i18next';
import { ActiveFilters } from '@/components/catalog/ActiveFilters';
import { StudyAreaFilters } from '@/components/catalog/StudyAreaFilters';
import { useCatalogFilterChips } from '@/components/catalog/useCatalogFilterChips';
import { CatalogHeader, CatalogToolbar } from '@/components/catalog/CatalogToolbar';
import { LearningContext } from '@/components/learning/LearningPathGuide';
import { PageState } from '@/components/layout/PageState';
import { SequenceList } from '@/components/sequence/SequenceList';
import { SuggestResourceCallout } from '@/components/suggestion/SuggestResourceCallout';
import { MonthlyChallenge } from '@/components/sequence/MonthlyChallenge';
import { useSequenceDirectory, useSequenceSummaries } from '@/features/sequences/useSequenceDirectory';
import { Pagination } from '@/components/course/Pagination';
import { PAGE_SIZE } from '@/entities/course/course.types';
import { filterSequences } from '@/entities/sequence/sequence';
import { countStudyAreas } from '@/shared/catalog/studyAreas';
import { useCatalogParams, type CatalogParamKey } from '@/shared/hooks/useCatalogParams';

const styles = stylex.create({ challenge: { marginBottom: spacing.xl } });

export default function Sequences() {
  const { t } = useTranslation();
  const { page, search, language, area, filter, reset } = useCatalogParams();
  const requireComplete = !!(search.trim() || language || area || page > 1);
  const { first, complete } = useSequenceDirectory(requireComplete);
  const directory = complete.data ?? (!requireComplete ? first.data : undefined);
  const results = useRef<HTMLDivElement>(null);
  const chips = useCatalogFilterChips({ search, language, area });
  const changePage = (value: number) => {
    filter('page', String(value));
    results.current?.scrollIntoView({ block: 'start' });
    results.current?.focus({ preventScroll: true });
  };
  const unfilteredArea = filterSequences(directory ?? [], search, language);
  const matching = area ? filterSequences(unfilteredArea, '', '', area) : unfilteredArea;
  const areaCounts = complete.data ? countStudyAreas(unfilteredArea, sequence => sequence.title + ' ' + sequence.description) : undefined;
  const pageEntries = matching.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const pageIds = pageEntries.map(sequence => sequence.id);
  const summaries = useSequenceSummaries(pageIds, !!directory);
  const rememberDeparture = useCatalogContinuity(results, !!directory && !first.isError && (!pageIds.length || summaries.isSuccess || summaries.isError));
  const pageItems = summaries.data ?? pageEntries;
  const blockingError = first.error ?? (requireComplete ? complete.error : null);
  const retry = () => { if (first.isError) void first.refetch(); if (complete.isError) void complete.refetch(); };
  const loading = !directory;
  const videoFilters = new URLSearchParams({ type: 'video' });
  if (search.trim()) videoFilters.set('search', search.trim());
  if (language) videoFilters.set('language', language);
  if (area) videoFilters.set('area', area);
  return <>
    <StaticPageSeo path="/sequences" />
    <CatalogHeader accent="sequences" title={t('sequences.title')} description={t('sequences.description')} total={complete.data?.length}
      action={<Button asChild layout="contextual" variant="outline">
        <SectionLink hash="#sequence-search">{t('sequences.search')}<ArrowDown aria-hidden="true" /></SectionLink>
      </Button>} />
    <LearningContext focus="sequence" />
    <div className="mb-6"><CampusDiscovery discovery="chain" /></div>
    <MonthlyChallenge xstyle={styles.challenge} />
    <p className="mt-4 max-w-prose text-sm text-muted-foreground">{t('sequences.notice')}</p>
    <CatalogToolbar
      searchId="sequence-search"
      search={search}
      language={language}
      onFilter={filter}
      searchLabel={t('sequences.search')}
      searchPlaceholder={t('sequences.searchPlaceholder')}
    />
    <StudyAreaFilters value={area} onChange={value => filter('area', value)} counts={areaCounts} total={complete.data ? unfilteredArea.length : undefined} />
    <ActiveFilters count={complete.data ? matching.length : undefined} filters={chips}
      onRemove={key => filter(key as CatalogParamKey, '')} onReset={reset} />
    <div ref={results} onClickCapture={rememberDeparture} tabIndex={-1} aria-label={t('sequences.results')} className="scroll-mt-24 outline-none">
      {blockingError ? <PageState level="h2" title={t('common.error')} description={blockingError.message} retry={retry} />
        : loading ? <PageState loading />
        : pageItems.length ? <SequenceList sequences={pageItems} />
        : chips.length || page > 1 ? <PageState level="h2" title={t('sequences.noMatches')} description={t('sequences.noMatchesText')} />
        : <PageState level="h2" title={t('sequences.empty')} description={t('sequences.emptyText')} />}
      {!blockingError && summaries.isError && <PageState compact level="h2" title={t('common.error')} description={summaries.error.message} retry={() => void summaries.refetch()} />}
      {complete.isSuccess && !blockingError && <Pagination page={page} total={matching.length} onChange={changePage} />}
      {!requireComplete && !blockingError && !loading && !complete.isSuccess && (complete.error
        ? <PageState compact level="h2" title={t('common.error')} description={complete.error.message} retry={() => void complete.refetch()} />
        : <PageState compact loading />)}
    </div>
    {complete.isSuccess && !blockingError && <div className="mt-8 space-y-5">
      {!matching.length && <Link to={`/resources?${videoFilters}`} className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4">
        {t('suggest.invite.sequences.browseVideos')}
      </Link>}
      <SuggestResourceCallout context="sequences" />
    </div>}
  </>;
}
