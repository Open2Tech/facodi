import { contentTone } from '@/components/catalog/contentTone';
import { badgeLayoutClass } from '@/components/ui/badgeLayoutClass';
import { cn } from '@/lib/utils';

/** Coloured content-type label with its icon; colour is decorative, the text names the type. */
export function TypeBadge({ type, label, className }: { type: string; label: string; className?: string }) {
  const { icon: Icon, fill } = contentTone(type);
  return <span className={cn(badgeLayoutClass, 'font-mono text-xs font-medium uppercase text-brand-ink', fill, className)}>
    <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /><span className="min-w-0 [overflow-wrap:anywhere]">{label}</span>
  </span>;
}
