import type { ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router-dom';
import { sheetSurfaceClass, contentTitleClass } from './surfaceClass';
import { cn } from '@/lib/utils';
import { safeExternalUrl } from '@/shared/lib/navigation';

const ACCENTS = {
  module: 'border-t-brand-mint hover:bg-brand-mint/10',
  document: 'border-t-brand-mint hover:bg-brand-mint/10',
  external_resource: 'border-t-brand-cyan hover:bg-brand-cyan/10',
  playlist: 'border-t-brand-pink hover:bg-brand-pink/10',
  video: 'border-t-brand-pink',
  neutral: 'border-t-primary',
} as const;
export type LearningCardTone = keyof typeof ACCENTS;

/** Shared full-card focus, contrast and content-type accents. Keep row geometry with each caller. */
function learningCardClass(tone: LearningCardTone = 'neutral', className?: string) {
  return cn(sheetSurfaceClass, 'group flex h-full flex-col border-t-4 transition-colors hover:border-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none',
    ACCENTS[tone], className);
}

export const learningRowFocus = 'transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring motion-reduce:transition-none';

/** A single primary link fills a relative card; independent secondary controls sit above it. */
export const learningCardPrimaryLink = 'decoration-2 underline-offset-4 group-hover:underline after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring';
export const learningCardSecondaryControl = 'relative z-10';

type CardProps = Omit<LinkProps, 'to' | 'children' | 'className'> & {
  to: string; tone?: LearningCardTone; children: ReactNode; className?: string; external?: string;
};

/** One interactive element per full card. External destinations are validated again at this boundary. */
export function LearningCard({ to, tone, children, className, external, ...props }: CardProps) {
  const href = safeExternalUrl(external);
  const surface = learningCardClass(tone, className);
  if (href) return <a href={href} target="_blank" rel="noopener noreferrer" aria-label={props['aria-label']} className={surface}>{children}</a>;
  return <Link to={to} {...props} className={surface}>{children}</Link>;
}

export function LearningCardTitle({ as: Tag = 'span', children, className }: {
  as?: 'span' | 'h2' | 'h3' | 'h4'; children: ReactNode; className?: string;
}) {
  return <Tag className={cn(contentTitleClass, 'decoration-2 underline-offset-4 group-hover:underline group-focus-within:underline', className)}>{children}</Tag>;
}
