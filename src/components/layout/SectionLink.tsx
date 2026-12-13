import type { ComponentProps } from 'react';
import { Link, useLocation } from 'react-router-dom';

type SectionLinkProps = Omit<ComponentProps<typeof Link>, 'to' | 'state'> & {
  hash: `#${string}`;
};

/** Same-page navigation must retain the router state that carries the learner's origin. */
export function SectionLink({ hash, onClick, ...props }: SectionLinkProps) {
  const { pathname, search, state } = useLocation();
  return <Link {...props} to={{ pathname, search, hash }} state={state} onClick={event => {
    onClick?.(event);
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || (event.currentTarget.target && event.currentTarget.target !== '_self')) return;
    const target = document.getElementById(hash.slice(1));
    if (!target) return;
    // Scroll a labelled field with its caption, but keep keyboard focus on the control.
    const scrollTarget = target.closest('label') ?? target;
    // Headings and sections are not normally focusable. Keep them out of the tab order.
    if (!target.hasAttribute('tabindex') && target.tabIndex < 0) target.setAttribute('tabindex', '-1');
    // The sticky header can wrap at intermediate widths and with longer translations.
    // Respect existing section spacing, but keep the destination below the actual header.
    const header = document.querySelector<HTMLElement>('header[data-site-header]');
    const previousMargin = scrollTarget.style.scrollMarginTop;
    if (header) {
      const currentMargin = Number.parseFloat(window.getComputedStyle(scrollTarget).scrollMarginTop) || 0;
      const requiredMargin = header.getBoundingClientRect().height + 16;
      if (requiredMargin > currentMargin) scrollTarget.style.scrollMarginTop = `${requiredMargin}px`;
    }
    try {
      scrollTarget.scrollIntoView?.({ block: 'start', behavior: 'instant' });
      target.focus({ preventScroll: true });
    } finally {
      scrollTarget.style.scrollMarginTop = previousMargin;
    }
  }} />;
}
