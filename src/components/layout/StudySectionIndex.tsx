import { ArrowDown, type LucideIcon } from 'lucide-react';
import { SectionLink } from './SectionLink';
import { useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';

export interface StudySectionItem {
  hash: `#${string}`;
  label: string;
  icon: LucideIcon;
  count?: number;
  visible?: boolean;
}

/** One accessible in-page navigation pattern for learning detail pages. */
export function StudySectionIndex({ label, sections }: { label: string; sections: readonly StudySectionItem[] }) {
  const { hash: currentHash } = useLocation();
  const available = sections.filter(item => item.visible !== false);
  if (!available.length) return null;
  return <nav aria-label={label} className="mt-6 border border-input bg-card p-3 sm:p-4">
    <h2 className="mb-3 font-mono text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</h2>
    <ul className="grid grid-cols-1 gap-2 min-[400px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
      {available.map(({ hash, label: title, icon: Icon, count }) => <li key={hash} className="min-w-0">
        <SectionLink hash={hash} aria-label={title + (count != null && count > 0 ? ' ' + count : '')}
          aria-current={currentHash === hash ? 'location' : undefined}
          className={cn('flex min-h-12 items-center gap-2 border border-input px-2.5 py-2 text-sm font-semibold transition-colors hover:border-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none',
            currentHash === hash && 'border-foreground bg-muted')}>
          <Icon className="h-4 w-4 shrink-0 text-foreground" aria-hidden="true" />
          <span className="min-w-0 flex-1 break-words">{title}</span>
          {count != null && count > 0 && <span className="font-mono text-xs tabular-nums text-muted-foreground">{count}</span>}
          <ArrowDown className="hidden h-3.5 w-3.5 shrink-0 sm:block" aria-hidden="true" />
        </SectionLink>
      </li>)}
    </ul>
  </nav>;
}
