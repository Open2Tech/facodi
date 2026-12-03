import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface LearningFact {
  key: string;
  label: string;
  value: ReactNode;
  icon?: LucideIcon;
}

export function LearningFacts({ facts, layout = 'panel' }: {
  facts: readonly LearningFact[];
  layout?: 'panel' | 'grid';
}) {
  if (!facts.length) return null;
  return <dl className={layout === 'panel' ? 'min-w-0 divide-y divide-input' : 'mt-6 grid min-w-0 border-t border-input sm:grid-cols-2'}>
    {facts.map(({ key, label, value, icon: Icon }) => <div key={key} className={cn(
      'flex min-w-0 flex-wrap items-start justify-between gap-x-4 gap-y-1 py-3 text-sm',
      layout === 'panel' ? 'px-5' : 'border-b border-input sm:odd:pr-6 sm:even:pl-6'
    )}>
      <dt className="flex min-w-0 max-w-full items-start gap-2 [overflow-wrap:anywhere] text-muted-foreground">
        {Icon && <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />}
        <span className="min-w-0 [overflow-wrap:anywhere]">{label}</span>
      </dt>
      <dd className="min-w-0 max-w-full [overflow-wrap:anywhere] text-left sm:text-right font-mono tabular-nums">{value}</dd>
    </div>)}
  </dl>;
}
