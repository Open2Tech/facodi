import { AcademicSource } from '@/components/course/AcademicSource';
import type { ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import { LearningCard, LearningCardTitle } from '@/components/layout/LearningCard';
import { contentTone } from '@/components/catalog/contentTone';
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

const MATERIAL_TYPES = { module: 'module', reading: 'external_resource', playlist: 'playlist' } as const;

export function UnitMaterialCard({ kind, to, title, description, action, metadata }: {
  kind: keyof typeof MATERIAL_TYPES; to: string; title: string; description?: string | null; action: string; metadata?: unknown;
}) {
  const tone = MATERIAL_TYPES[kind];
  const { icon: Icon, fill } = contentTone(tone);
  return <li className="min-w-0">
    <LearningCard to={to} tone={tone} aria-label={`${title} ${action}`} className="gap-3 p-4 sm:p-5">
      <span className={cn('grid h-8 w-8 shrink-0 place-items-center border border-foreground text-brand-ink', fill)} aria-hidden="true"><Icon className="h-4 w-4" /></span>
      <LearningCardTitle>{title}</LearningCardTitle>
      {kind === 'reading' && <AcademicSource metadata={metadata} compact />}
      {description && <span className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">{description}</span>}
      <span className="mt-auto inline-flex items-center gap-2 pt-2 text-sm font-semibold">{action}<ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" /></span>
    </LearningCard>
  </li>;
}
