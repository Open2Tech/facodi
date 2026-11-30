import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';

interface RelatedMaterial {
  id: string;
  slug: string;
  title: string;
  description?: string | null;
}

export function ResourceRelatedList({ items, destination = 'resources', numbered = false, descriptions = true, className }: {
  items: readonly RelatedMaterial[];
  destination?: 'resources' | 'sequences';
  numbered?: boolean;
  descriptions?: boolean;
  className?: string;
}) {
  const List = numbered ? 'ol' : 'ul';
  return <List className={cn('mt-5 divide-y divide-input border-y border-input', className)}>
    {items.map((item, index) => <li key={item.id} className="min-w-0">
      <Link to={`/${destination}/${encodeURIComponent(item.slug)}`}
        className="group flex min-h-12 items-start gap-3 px-2 py-4 transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:gap-4">
        {numbered && <span aria-hidden="true" className="w-7 shrink-0 pt-0.5 font-mono text-xs tabular-nums text-muted-foreground">{String(index + 1).padStart(2, '0')}</span>}
        <span className="min-w-0 flex-1">
          <span className="block break-words font-semibold leading-snug group-hover:underline group-hover:underline-offset-4">{item.title}</span>
          {descriptions && item.description && <span className="mt-1 line-clamp-2 block break-words text-sm leading-relaxed text-muted-foreground">{item.description}</span>}
        </span>
        <ArrowRight className="mt-1 h-4 w-4 shrink-0" aria-hidden="true" />
      </Link>
    </li>)}
  </List>;
}
