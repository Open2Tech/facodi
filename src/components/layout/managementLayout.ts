import type { HTMLAttributes } from 'react';
import { sectionTitleClass } from './surfaceClass';

/** Management headings keep long translated labels within the viewport. */
export const managementHeading = sectionTitleClass + ' text-xl';

/** Keep native table semantics while exposing its scroll area to keyboard users. */
export function managementTableRegion(headingId: string): HTMLAttributes<HTMLDivElement> {
  return { role: 'region', 'aria-labelledby': headingId, tabIndex: 0, className: 'min-w-0 max-w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring' };
}
