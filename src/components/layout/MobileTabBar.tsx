import type { MouseEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Clapperboard, Compass, House, ListOrdered, NotebookPen, type LucideIcon } from 'lucide-react';
import { useAuth } from '@/features/auth/useAuth';
import { mobileTabs, type MobileTabKey } from '@/shared/lib/navigation';
import { cn } from '@/lib/utils';

const TAB_STYLE: Record<MobileTabKey, { icon: LucideIcon; tone: string }> = {
  home: { icon: House, tone: 'bg-brand-cyan' },
  explore: { icon: Compass, tone: 'bg-primary' },
  paths: { icon: ListOrdered, tone: 'bg-brand-pink' },
  culture: { icon: Clapperboard, tone: 'bg-brand-coral' },
  notes: { icon: NotebookPen, tone: 'bg-brand-mint' },
};

/** Primary areas for phones; the header menu keeps only what these tabs do not reach. */
export function MobileTabBar() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { pathname } = useLocation();
  const tabs = mobileTabs(!!user && !user.is_anonymous);
  const labels: Record<MobileTabKey, string> = { home: t('nav.home'), explore: t('nav.explore'), paths: t('nav.paths'), culture: t('culture.nav'), notes: t('nav.notes') };

  // Re-selecting the current area returns to its top, as in native tab bars.
  function reselect(event: MouseEvent, to: string) {
    if (pathname !== to) return;
    event.preventDefault();
    window.scrollTo({ top: 0, behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }

  return <nav data-tab-bar aria-label={t('nav.tabs')}
    className="fixed inset-x-0 bottom-0 z-30 border-t border-foreground/25 bg-background pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] min-[800px]:hidden print:hidden">
    <ul className="mx-auto grid h-16 max-w-lg grid-cols-5 [@media(max-height:500px)]:h-12">
      {tabs.map(({ key, to, active }) => {
        const { icon: Icon, tone } = TAB_STYLE[key];
        const current = active(pathname);
        return <li key={key} className="min-w-0">
          <Link to={to} aria-current={current ? 'page' : undefined} onClick={event => reselect(event, to)}
            className="group flex h-full flex-col items-center justify-center gap-1 text-[11px] font-semibold leading-none text-muted-foreground transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring aria-[current=page]:text-foreground">
            <span aria-hidden="true" className={cn('grid h-7 w-12 place-items-center transition-[background-color,transform] duration-150 ease-out group-active:scale-90 [@media(max-height:500px)]:h-6',
              current ? `${tone} text-ink` : 'group-hover:bg-muted')}>
              <Icon className="size-5" strokeWidth={current ? 2.25 : 1.75} />
            </span>
            <span className="max-w-full truncate px-1 [@media(max-height:500px)]:sr-only">{labels[key]}</span>
          </Link>
        </li>;
      })}
    </ul>
  </nav>;
}
