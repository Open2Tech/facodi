import { useCallback, useEffect, useRef, type MouseEvent, type RefObject } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

type Departure = { url: string; href: string; scroll: number; offset: number };
// Public catalogue positions only, bounded to this JS session; never persisted to browser storage.
const departures = new Map<string, Departure>();
const LIMIT = 40;

/** Restore a selected result after confirmed data loads, on POP or an explicit catalogue return. */
export function useCatalogContinuity(results: RefObject<HTMLDivElement | null>, ready: boolean) {
  const { pathname, search, hash, key, state } = useLocation();
  const navigationType = useNavigationType();
  const url = pathname + search + hash;
  const restored = useRef<string | null>(null);
  const cancelled = useRef<string | null>(null);

  useEffect(() => {
    const explicit = state && typeof state === 'object' && state.restoreCatalog === true;
    const departure = navigationType === 'POP' ? departures.get(key)
      : explicit ? [...departures.values()].reverse().find(item => item.url === url) : undefined;
    if (!departure || departure.url !== url || restored.current === key || cancelled.current === key) return;

    // Never override a user who has started interacting while data is loading.
    const cancel = () => { cancelled.current = key; };
    window.addEventListener('pointerdown', cancel);
    window.addEventListener('keydown', cancel);
    window.addEventListener('wheel', cancel, { passive: true });
    window.addEventListener('touchstart', cancel, { passive: true });
    const frame = ready ? requestAnimationFrame(() => {
      if (cancelled.current === key || !results.current) return;
      restored.current = key;
      const link = Array.from(results.current.querySelectorAll<HTMLAnchorElement>('a[href]')).find(anchor => anchor.href === departure.href);
      const active = document.activeElement;
      const canFocus = active === document.body || active === document.documentElement || active?.id === 'main' || active === results.current;
      const target = link ?? results.current;
      if (canFocus) target.focus({ preventScroll: true });
      // Keep the selected row at the former viewport offset even if content above it changed.
      const top = link ? window.scrollY + link.getBoundingClientRect().top - departure.offset : departure.scroll;
      window.scrollTo({ top: Math.max(0, top), behavior: 'instant' });
    }) : undefined;
    return () => {
      if (frame !== undefined) cancelAnimationFrame(frame);
      window.removeEventListener('pointerdown', cancel);
      window.removeEventListener('keydown', cancel);
      window.removeEventListener('wheel', cancel);
      window.removeEventListener('touchstart', cancel);
    };
  }, [key, url, navigationType, state, ready, results]);

  return useCallback((event: MouseEvent<HTMLDivElement>) => {
    if (!ready || event.defaultPrevented || event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (!(event.target instanceof Element)) return;
    const link = event.target.closest<HTMLAnchorElement>('a[href]');
    if (!link || !event.currentTarget.contains(link) || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
    const destination = new URL(link.href);
    if (destination.origin !== window.location.origin || destination.pathname === pathname) return;
    departures.delete(key);
    departures.set(key, { url, href: link.href, scroll: window.scrollY, offset: link.getBoundingClientRect().top });
    if (departures.size > LIMIT) departures.delete(departures.keys().next().value!);
  }, [ready, key, url, pathname]);
}
