import { cn } from '@/lib/utils';
import { progressTrackClass, progressFillClass } from './progressStyle';

export function normalizeCounts(completed: number, total: number) {
  const safeTotal = Number.isFinite(total) ? Math.max(0, Math.floor(total)) : 0;
  const safeCompleted = Number.isFinite(completed) ? Math.max(0, Math.min(safeTotal, Math.floor(completed))) : 0;
  return { total: safeTotal, completed: safeCompleted, percent: safeTotal ? Math.round(safeCompleted / safeTotal * 100) : 0 };
}

/** A count-based track; callers keep their localized visible summary. No invented ARIA range for an empty set. */
export function CountProgressTrack({ completed, total, label, valueText, className }: {
  completed: number; total: number; label: string; valueText?: string; className?: string;
}) {
  const range = normalizeCounts(completed, total);
  return <div role={range.total > 0 ? 'progressbar' : undefined}
    aria-label={range.total > 0 ? label : undefined}
    aria-hidden={range.total === 0 || undefined}
    aria-valuemin={range.total > 0 ? 0 : undefined}
    aria-valuemax={range.total > 0 ? range.total : undefined}
    aria-valuenow={range.total > 0 ? range.completed : undefined}
    aria-valuetext={range.total > 0 ? valueText : undefined}
    className={cn(progressTrackClass, className)}>
    <div className={cn(progressFillClass, range.completed === range.total && range.total > 0 ? 'bg-brand-mint' : 'bg-primary', range.completed > 0 && 'border-r border-brand-ink')}
      style={{ width: range.percent + '%' }} />
  </div>;
}
