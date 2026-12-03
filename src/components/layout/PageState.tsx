import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { learningActionClass } from './learningActionClass';
import { sheetSurfaceClass, sectionTitleClass } from './surfaceClass';
import { cn } from '@/lib/utils';

export function PageState({ loading, title, description, retry, level = 'h1', compact = false, action, className }: {
  loading?: boolean; title?: string; description?: string; retry?: () => void;
  level?: 'h1' | 'h2' | 'h3' | 'h4';
  compact?: boolean; action?: ReactNode; className?: string;
}) {
  const Heading = level;
  const { t } = useTranslation();
  if (loading) return <div role="status" aria-label={t('common.loading')} className={cn(
    compact ? 'py-6 text-sm text-muted-foreground' : 'space-y-5 py-12', className
  )}>
    <span className={compact ? undefined : 'sr-only'}>{t('common.loading')}</span>
    {!compact && <div aria-hidden="true" className="space-y-5">
      <Skeleton className="h-10 w-2/3 motion-reduce:animate-none" />
      <Skeleton className="h-6 w-full motion-reduce:animate-none" />
      <Skeleton className="h-48 w-full motion-reduce:animate-none" />
    </div>}
  </div>;
  const Container = compact ? 'div' : 'section';
  return <Container className={cn(
    sheetSurfaceClass, 'border-t-4',
    compact ? 'my-4 p-4 text-sm sm:p-5' : 'my-10 border-foreground p-6 sm:p-10',
    retry ? 'border-t-brand-coral' : 'border-t-brand-cyan', className,
  )}>
    <div role={retry ? 'alert' : 'status'}>
      {title && <Heading className={cn(sectionTitleClass, compact ? 'text-lg' : 'text-2xl')}>{title}</Heading>}
      {description && <p className={cn('max-w-prose [overflow-wrap:anywhere] text-muted-foreground', title && 'mt-3')}>{description}</p>}
    </div>
    {retry && <Button type="button" className={learningActionClass('secondary', 'mt-4')} variant="outline" onClick={retry}>{t('common.retry')}</Button>}
    {action && <div className="mt-3">{action}</div>}
  </Container>;
}
