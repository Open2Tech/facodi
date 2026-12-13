import * as stylex from '@stylexjs/stylex';

export const breakpoints = stylex.defineConsts({
  medium: '@media (min-width: 800px)',
  small: '@media (min-width: 640px)',
});

export const dimensions = stylex.defineConsts({
  borderThin: '1px',
  compactPhoneTabsHeight: '3rem',
  desktopHeaderHeight: '5rem',
  pageMaxWidth: '80rem',
  phoneTabsHeight: '4rem',
  progress: '10px',
  touch: '44px',
});

export const fonts = stylex.defineConsts({
  body: '"Space Grotesk", system-ui, sans-serif',
  mono: '"IBM Plex Mono", ui-monospace, monospace',
});

export const layers = stylex.defineConsts({
  bottomNavigation: '30',
  header: '40',
  modal: '60',
  overlay: '50',
  toast: '80',
});

export const motion = stylex.defineConsts({
  reduced: '@media (prefers-reduced-motion: reduce)',
});

export const radii = stylex.defineConsts({
  none: '0px',
  small: '2px',
});

export const shadows = stylex.defineConsts({
  control: '0 2px 4px rgba(0, 0, 0, 0.08)',
  dialog: '0 8px 16px rgba(0, 0, 0, 0.16)',
  panel: '0 4px 8px rgba(0, 0, 0, 0.12)',
});

export const spacing = stylex.defineConsts({
  lg: '24px',
  md: '16px',
  pageGutter: '20px',
  sm: '12px',
  xl: '32px',
  xs: '8px',
  xxl: '48px',
  xxs: '4px',
});

export const timings = stylex.defineConsts({
  fast: '150ms',
  normal: '300ms',
});
