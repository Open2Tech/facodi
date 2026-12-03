import { PageState } from '@/components/layout/PageState';
import { DashboardSectionHeading } from '@/components/dashboard/DashboardSectionHeading';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, ListVideo } from 'lucide-react';
import { useMySequences } from '@/features/sequences/useSequences';
import { learningRowFocus, LearningCardTitle } from '@/components/layout/LearningCard';
import { cn } from '@/lib/utils';
import { SequenceProgress } from './SequenceProgress';

const LIMIT = 4;

/** Sequences the learner is following, most recently active first. */
export function SequenceOverview() {
  const { t } = useTranslation();
  const query = useMySequences(LIMIT);
  return <section aria-labelledby="dashboard-sequences" className="mt-8">
    <DashboardSectionHeading id="dashboard-sequences" title={t('sequences.overviewTitle')} icon={ListVideo} accent="pink" aside={<>{!!query.data?.total && <p className="font-mono text-xs tabular-nums text-muted-foreground">{t('sequences.overviewTotal', { count: query.data.total })}</p>}</>} />
    {query.isError ? <PageState compact description={t('sequences.loadFailed')} retry={() => void query.refetch()} />
      : query.isPending ? <PageState compact loading />
      : !query.data.items.length ? <PageState compact description={t('sequences.overviewEmpty')} action={<Link to="/sequences" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold underline underline-offset-4">{t('sequences.browse')}<ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>} />
        : <ul className="divide-y divide-input border-b border-input">
          {query.data.items.map(item => <li key={item.slug}>
            <Link to={`/sequences/${encodeURIComponent(item.slug)}`} className={cn('group grid min-w-0 gap-x-8 gap-y-3 py-4 hover:bg-muted md:grid-cols-[minmax(0,1fr)_minmax(0,16rem)] sm:items-center sm:px-3', learningRowFocus)}>
              <LearningCardTitle className="min-w-0 [overflow-wrap:anywhere]">{item.title}</LearningCardTitle>
              <SequenceProgress completed={item.completed} total={item.total} label={t('sequences.progressLabel', { title: item.title })} />
            </Link>
          </li>)}
        </ul>}
    {!!query.data?.items.length && <p className="mt-3 text-sm">
      <Link to="/sequences" className="inline-flex items-center gap-2 font-semibold underline underline-offset-4">{t('sequences.browse')}<ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
    </p>}
  </section>;
}
