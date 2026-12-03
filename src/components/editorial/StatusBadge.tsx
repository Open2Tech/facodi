import { stateSwatch } from '@/components/editorial/statusTone';
import { badgeLayoutClass } from '@/components/ui/badgeLayoutClass';
import { cn } from '@/lib/utils';

export function StateSwatch({ status, className }: { status: string; className?: string }) {
  return <span aria-hidden="true" className={cn('inline-block h-2.5 w-2.5 shrink-0 border border-foreground/40', stateSwatch(status), className)} />;
}

/** Outlined editorial-state label; the swatch matches the admin distribution bars. */
export function StatusBadge({ status, label }: { status: string; label: string }) {
  return <span className={cn(badgeLayoutClass, 'border border-input font-mono text-xs font-medium uppercase')}>
    <StateSwatch status={status} /><span className="min-w-0 [overflow-wrap:anywhere]">{label}</span>
  </span>;
}
