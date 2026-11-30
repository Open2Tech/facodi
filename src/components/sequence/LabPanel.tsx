import { useId, type ReactNode } from 'react';
import { ClipboardCheck, FlaskConical } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Shared visual and accessible container. Existing chart labels can retain their heading IDs. */
export function LabPanel({ title, titleId, kind = 'simulation', children }: {
  title: string; titleId?: string; kind?: 'simulation' | 'challenge'; children: ReactNode;
}) {
  const generated = useId();
  const id = titleId ?? generated;
  const Icon = kind === 'challenge' ? ClipboardCheck : FlaskConical;
  return <section aria-labelledby={id} className={cn(
    'my-6 min-w-0 space-y-4 border border-input border-t-4 bg-card p-4 sm:p-5',
    kind === 'challenge' ? 'border-t-brand-mint' : 'border-t-brand-cyan'
  )}>
    <div className="flex items-start gap-3">
      <span className={cn('grid h-8 w-8 shrink-0 place-items-center border border-foreground text-brand-ink',
        kind === 'challenge' ? 'bg-brand-mint' : 'bg-brand-cyan')} aria-hidden="true">
        <Icon className="h-4 w-4" />
      </span>
      <h2 id={id} className="min-w-0 break-words pt-1 text-lg font-semibold tracking-tight">{title}</h2>
    </div>
    {children}
  </section>;
}
