import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** Titled settings block; `scroll-mt` keeps anchored headings clear of the sticky header. */
export function ProfileSection({ id, title, description, accent = 'border-t-input', children }: { id: string; title: string; description: string; accent?: string; children: ReactNode }) {
  return <section id={id} tabIndex={-1} aria-labelledby={`${id}-title`} className={cn('min-w-0 scroll-mt-28 border border-input border-t-4 bg-card p-4 sm:p-6', accent)}>
    <h2 id={`${id}-title`} className="text-2xl font-semibold tracking-tight">{title}</h2>
    <p className="mt-2 max-w-prose text-sm text-muted-foreground">{description}</p>
    <div className="mt-6">{children}</div>
  </section>;
}
