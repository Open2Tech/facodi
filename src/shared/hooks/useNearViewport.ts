import { useEffect, useRef, useState } from 'react';

/** Load secondary content once its placeholder approaches the viewport.
 * Eager fallback preserves access in browsers without IntersectionObserver. */
export function useNearViewport(force = false) {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  const enabled = seen || force;
  useEffect(() => {
    if (enabled) return;
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setSeen(true);
      return;
    }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        setSeen(true);
        observer.disconnect();
      }
    }, { rootMargin: '600px 0px' });
    observer.observe(node);
    return () => observer.disconnect();
  }, [enabled]);
  return { ref, enabled };
}
