import { useTranslation } from 'react-i18next';
import { completionPercent } from '@/entities/sequence/sequence';
import { cn } from '@/lib/utils';

/** Square progress track; the visible text carries the numbers, the bar only illustrates them. */
export function SequenceProgress({ completed, total, label, className }: { completed: number; total: number; label: string; className?: string }) {
  const { t } = useTranslation();
  const safeTotal = Number.isFinite(total) ? Math.max(0, Math.floor(total)) : 0;
  const safeCompleted = Number.isFinite(completed) ? Math.max(0, Math.min(safeTotal, Math.floor(completed))) : 0;
  const percent = completionPercent(safeCompleted, safeTotal);
  const count = t('sequences.progressCount', { completed: safeCompleted, total: safeTotal });
  return <div className={className}>
    <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm">
      <span className="font-medium">{count}</span>
      <span className="font-mono tabular-nums text-muted-foreground">{percent}%</span>
    </div>
    <div role={safeTotal > 0 ? 'progressbar' : undefined} aria-label={safeTotal > 0 ? label : undefined}
      aria-hidden={safeTotal === 0 || undefined} aria-valuemin={safeTotal > 0 ? 0 : undefined}
      aria-valuemax={safeTotal > 0 ? safeTotal : undefined} aria-valuenow={safeTotal > 0 ? safeCompleted : undefined}
      aria-valuetext={safeTotal > 0 ? count : undefined} className="mt-2 h-2.5 border border-foreground bg-background">
      <div className={cn('h-full transition-[width] duration-500 ease-out motion-reduce:transition-none', percent === 100 ? 'bg-brand-mint' : 'bg-primary')}
        style={{ width: `${percent}%` }} />
    </div>
  </div>;
}
