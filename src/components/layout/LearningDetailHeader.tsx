import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

const accents = {
  course: 'border-t-primary',
  unit: 'border-t-brand-orange',
  sequence: 'border-t-brand-pink',
  module: 'border-t-brand-mint',
  resource: 'border-t-brand-cyan',
} as const;

/** Shared header for curricular and open-learning detail pages.
 * Domain pages own their badges, metadata, actions and optional progress panel.
 */
export function LearningDetailHeader({ kind, title, beforeTitle, children, aside }: {
  kind: keyof typeof accents;
  title: string;
  beforeTitle?: ReactNode;
  children?: ReactNode;
  aside?: ReactNode;
}) {
  const academic = kind === 'course' || kind === 'unit';
  return <header className={cn(
    'min-w-0 border-b border-foreground border-t-4 pb-7 pt-5 sm:pb-10 sm:pt-6', accents[kind],
    kind === 'resource' ? 'sm:pb-8' : kind === 'module' ? 'sm:pb-9' : undefined,
    aside && 'grid grid-cols-[minmax(0,1fr)] gap-6 sm:gap-8 lg:items-end [&>*]:min-w-0',
    aside && (kind === 'resource' ? 'lg:grid-cols-[minmax(0,1fr)_22rem]' : 'lg:grid-cols-[minmax(0,1fr)_20rem]')
  )}>
    <div className="min-w-0">
      {beforeTitle}
      <h1 className={cn('max-w-4xl [overflow-wrap:anywhere] text-3xl font-semibold leading-[1.05] tracking-[-0.03em] [text-wrap:balance]',
        academic ? 'sm:text-6xl' : 'sm:text-5xl')}>{title}</h1>
      {children}
    </div>
    {aside}
  </header>;
}

/** Standard addressable heading for learning sections; preserve native h2 semantics. */
export function LearningSectionHeading({ id, children, size = 'default' }: {
  id: string; children: ReactNode; size?: 'default' | 'large';
}) {
  return <h2 id={id} tabIndex={-1} className={cn('min-w-0 scroll-mt-28 [overflow-wrap:anywhere] font-semibold tracking-[-0.02em]',
    size === 'large' ? 'text-3xl' : 'text-2xl')}>{children}</h2>;
}
