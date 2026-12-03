import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { sectionTitleClass } from '@/components/layout/surfaceClass';
import { cn } from '@/lib/utils';

const accents = {
  pink: 'bg-brand-pink',
  mint: 'bg-brand-mint',
  cyan: 'bg-brand-cyan',
  sun: 'bg-primary',
  orange: 'bg-brand-orange',
} as const;

export function DashboardSectionHeading({ id, title, icon: Icon, accent, aside }: {
  id: string; title: string; icon: LucideIcon; accent: keyof typeof accents; aside?: ReactNode;
}) {
  return <div className="flex min-w-0 flex-wrap items-end justify-between gap-3 border-b border-foreground pb-3">
    <h2 id={id} tabIndex={-1} className={cn(sectionTitleClass, 'flex scroll-mt-28 items-center gap-3 text-xl sm:text-2xl')}>
      <span className={cn('grid h-9 w-9 shrink-0 place-items-center border border-foreground text-brand-ink', accents[accent])} aria-hidden="true">
        <Icon className="h-5 w-5" strokeWidth={1.75} />
      </span>
      <span className="min-w-0 [overflow-wrap:anywhere]">{title}</span>
    </h2>
    {aside}
  </div>;
}
