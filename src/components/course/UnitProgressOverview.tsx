import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { SequenceProgress } from '@/components/sequence/SequenceProgress';
import { SectionLink } from '@/components/layout/SectionLink';
import { useMySequences } from '@/features/sequences/useSequences';
import { unitSequenceCoverage } from '@/entities/course/unitSequenceProgress';
import type { SequenceSummary } from '@/entities/sequence/sequence';

export function UnitProgressOverview({ sequences, reviewHref }: { sequences: readonly SequenceSummary[]; reviewHref?: string }) {
  const { t } = useTranslation();
  // Shares the same owner-keyed cache as the composed classroom and resume action.
  const overview = useMySequences(100);
  if (!overview.isSuccess) return null;
  const { total, known, completed } = unitSequenceCoverage(sequences, overview.data?.items ?? []);
  if (!total || !known) return null;
  return <section aria-labelledby="unit-progress-heading" className="mt-6 border border-input border-t-4 border-t-brand-cyan bg-card p-4 sm:p-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 id="unit-progress-heading" className="text-xl font-semibold tracking-tight">{t('unitProgress.title')}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t('unitProgress.scope')}</p>
      </div>
      <SectionLink hash="#unit-study-path" className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        {t('sequences.forUnit')}
      </SectionLink>
    </div>
    {known === total
      ? <SequenceProgress className="mt-4 max-w-xl" completed={completed} total={total} label={t('unitProgress.title')} />
      : <div className="mt-4">
          <p className="font-semibold">{t('unitProgress.confirmed', { completed, total })}</p>
          <p className="mt-2 text-sm text-muted-foreground">{t('unitProgress.partial', { known, total })}</p>
        </div>}
    {reviewHref && known === total && completed === total && <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-input pt-4">
      <p className="min-w-0 max-w-prose text-sm text-muted-foreground">{t('unitProgress.reviewSuggestion')}</p>
      <Link to={reviewHref} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        {t('studyModules.guidedAssessment')}<ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
      </Link>
    </div>}
  </section>;
}
