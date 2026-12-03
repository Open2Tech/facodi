import { useTranslation } from 'react-i18next';
import { CountProgressTrack, normalizeCounts } from '@/components/ui/CountProgressTrack';

/** Square progress track; the visible text carries the numbers, the bar only illustrates them. */
export function SequenceProgress({ completed, total, label, className }: { completed: number; total: number; label: string; className?: string }) {
  const { t } = useTranslation();
  const { total: safeTotal, completed: safeCompleted, percent } = normalizeCounts(completed, total);
  const count = t('sequences.progressCount', { completed: safeCompleted, total: safeTotal });
  return <div className={className}>
    <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm">
      <span className="font-medium">{count}</span>
      <span className="font-mono tabular-nums text-muted-foreground">{percent}%</span>
    </div>
    <CountProgressTrack className="mt-2" completed={safeCompleted} total={safeTotal} label={label} valueText={count} />
  </div>;
}
