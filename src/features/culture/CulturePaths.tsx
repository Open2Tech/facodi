import { useTranslation } from 'react-i18next';
import { PageState } from '@/components/layout/PageState';
import { Pagination } from '@/components/course/Pagination';
import { SequenceList } from '@/components/sequence/SequenceList';
import { cultureSequences } from '@/entities/culture/culture';
import { PAGE_SIZE } from '@/entities/course/course.types';
import { useCultureSequences } from '@/features/sequences/useSequences';

/** Mounted only on the cultural paths view; queries only the cultural subset of the native public sequences. */
export function CulturePaths({ page, onPage }: { page: number; onPage: (page: number) => void }) {
  const { t } = useTranslation();
  const query = useCultureSequences();
  const sequences = cultureSequences(query.data ?? []);
  const items = sequences.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  return <section aria-labelledby="culture-paths" aria-busy={query.isPending || undefined} className="space-y-5">
    <div className="border-b border-input pb-4">
      <h2 id="culture-paths" className="text-2xl font-semibold tracking-tight">{t('culture.paths.title')}</h2>
      <p className="mt-2 max-w-prose text-sm text-muted-foreground">{t('culture.paths.description')}</p>
    </div>
    {query.isPending ? <PageState loading /> : query.error ? <PageState level="h3" title={t('common.error')} retry={() => void query.refetch()} /> :
      !sequences.length ? <PageState level="h3" title={t('culture.paths.empty')} description={t('culture.paths.emptyDescription')} /> :
      <><SequenceList sequences={items} headingLevel={3} showUnits={false} /><Pagination page={page} total={sequences.length} onChange={onPage} /></>}
  </section>;
}
