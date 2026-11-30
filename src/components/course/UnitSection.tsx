import type { ReactNode } from 'react';
import { ArrowRight, BookOpen, ExternalLink, ListVideo } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';

export function UnitSection({ id, title, description, children }: {
  id: string; title: string; description?: string; children: ReactNode;
}) {
  return <section aria-labelledby={id} className="min-w-0 border-t border-input pt-9">
    <h2 id={id} tabIndex={-1} className="scroll-mt-28 text-2xl font-semibold tracking-tight">{title}</h2>
    {description && <p className="mt-2 max-w-prose text-sm leading-relaxed text-muted-foreground">{description}</p>}
    {children}
  </section>;
}

const MATERIAL_STYLES = {
  module: { icon: BookOpen, line: 'border-t-brand-mint hover:bg-brand-mint/10', fill: 'bg-brand-mint' },
  reading: { icon: ExternalLink, line: 'border-t-brand-cyan hover:bg-brand-cyan/10', fill: 'bg-brand-cyan' },
  playlist: { icon: ListVideo, line: 'border-t-brand-pink hover:bg-brand-pink/10', fill: 'bg-brand-pink' },
} as const;

export function UnitMaterialCard({ kind, to, title, description, action }: {
  kind: keyof typeof MATERIAL_STYLES; to: string; title: string; description?: string | null; action: string;
}) {
  const { icon: Icon, line, fill } = MATERIAL_STYLES[kind];
  return <li className="min-w-0">
    <Link to={to} aria-label={`${title} ${action}`} className={cn('group flex h-full flex-col gap-3 border border-input border-t-4 bg-card p-4 transition-colors hover:border-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-5', line)}>
      <span className={cn('grid h-8 w-8 shrink-0 place-items-center border border-foreground text-brand-ink', fill)} aria-hidden="true"><Icon className="h-4 w-4" /></span>
      <span className="break-words font-semibold leading-snug group-hover:underline group-hover:underline-offset-4">{title}</span>
      {description && <span className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">{description}</span>}
      <span className="mt-auto inline-flex items-center gap-2 pt-2 text-sm font-semibold">{action}<ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" /></span>
    </Link>
  </li>;
}
