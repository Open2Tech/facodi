import { ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { SequenceLink } from '@/components/sequence/SequenceLink';
import { SequenceProgress } from '@/components/sequence/SequenceProgress';
import { useMySequences } from '@/features/sequences/useSequences';
import { sequenceInUnitPath } from '@/entities/course/course.paths';
import type { SequenceProgressSummary } from '@/entities/sequence/sequence';

/** Recent activity only: absence from the bounded overview is not evidence of zero progress. */
export function findUnitResume(items: readonly SequenceProgressSummary[], slugs: readonly string[]) {
  const available = new Set(slugs);
  return items.find(item => available.has(item.slug) && item.total > 0
    && item.started > 0 && item.completed >= 0 && item.completed < item.total) ?? null;
}

export function UnitResumeLearning({ slugs, courseSlug, unitSlug }: {
  slugs: readonly string[]; courseSlug?: string; unitSlug?: string;
}) {
  const { t } = useTranslation();
  // Existing authenticated, bounded overview RPC; no per-sequence progress requests.
  const recent = useMySequences(100);
  const current = findUnitResume(recent.data?.items ?? [], slugs);
  if (!recent.isSuccess || !current) return null;
  const href = courseSlug && unitSlug ? sequenceInUnitPath(current.slug, courseSlug, unitSlug)
    : '/sequences/' + encodeURIComponent(current.slug);
  return <section aria-label={t('continueLearning.eyebrow')}
    className="mt-6 flex flex-wrap items-center justify-between gap-4 border border-foreground bg-muted/30 p-4 sm:p-5">
    <div className="min-w-0 flex-1">
      <p className="font-mono text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('continueLearning.eyebrow')}</p>
      <h3 className="mt-2 break-words font-semibold">{current.title}</h3>
      <SequenceProgress className="mt-3 max-w-md" completed={current.completed} total={current.total}
        label={t('sequences.progressLabel', { title: current.title })} />
    </div>
    <SequenceLink sequenceSlug={current.slug} to={href}
      className="inline-flex min-h-11 items-center gap-2 border border-foreground bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      {t('continueLearning.cta')}<ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
    </SequenceLink>
  </section>;
}
