import * as stylex from '@stylexjs/stylex';
import { colors } from '@/shared/design/tokens.stylex';

const pulse = stylex.keyframes({ '50%': { opacity: 0.5 } });
const styles = stylex.create({
  base: {
    minWidth: 0,
    maxWidth: '100%',
    width: '100%',
    backgroundColor: colors.muted,
    animationName: { default: pulse, '@media (prefers-reduced-motion: reduce)': 'none' },
    animationDuration: '2s',
    animationTimingFunction: 'cubic-bezier(0.4, 0, 0.6, 1)',
    animationIterationCount: 'infinite',
  },
  heading: { height: '2.5rem', width: '66.666667%' },
  line: { height: '1.5rem' },
  summary: { height: '6rem' },
  panel: { height: '12rem' },
  details: { height: '14rem' },
  related: { height: '16rem' },
  video: { aspectRatio: '16 / 9' },
});

export function Skeleton({ shape }: { shape: Exclude<keyof typeof styles, 'base'> }) {
  return <div aria-hidden="true" {...stylex.props(styles.base, styles[shape])} />;
}
