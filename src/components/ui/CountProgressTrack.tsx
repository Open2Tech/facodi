import * as stylex from '@stylexjs/stylex';
import type { StyleXStyles } from '@stylexjs/stylex';
import { dimensions, timings } from '@/shared/design/constants.stylex';
import { colors } from '@/shared/design/tokens.stylex';

const styles = stylex.create({
  complete: {
    backgroundColor: colors.brandMint,
  },
  fill: (width: number) => ({
    backgroundColor: colors.primary,
    height: '100%',
    transitionDuration: {
      default: timings.normal,
      '@media (prefers-reduced-motion: reduce)': '0s',
    },
    transitionProperty: 'width',
    transitionTimingFunction: 'ease-out',
    width: `${width}%`,
  }),
  fillEdge: {
    borderColor: colors.brandInk,
    borderRightStyle: 'solid',
    borderRightWidth: dimensions.borderThin,
  },
  track: {
    backgroundColor: colors.background,
    borderColor: colors.foreground,
    borderStyle: 'solid',
    borderWidth: dimensions.borderThin,
    height: dimensions.progress,
    minWidth: 0,
    overflow: 'hidden',
    position: 'relative',
    width: '100%',
  },
});

export function normalizeCounts(completed: number, total: number) {
  const safeTotal = Number.isFinite(total) ? Math.max(0, Math.floor(total)) : 0;
  const safeCompleted = Number.isFinite(completed) ? Math.max(0, Math.min(safeTotal, Math.floor(completed))) : 0;
  return { total: safeTotal, completed: safeCompleted, percent: safeTotal ? Math.round(safeCompleted / safeTotal * 100) : 0 };
}

/** A count-based track; callers keep their localized visible summary. No invented ARIA range for an empty set. */
export function CountProgressTrack({ completed, total, label, valueText, xstyle }: {
  completed: number; total: number; label: string; valueText?: string; xstyle?: StyleXStyles<{ marginTop?: string }>;
}) {
  const range = normalizeCounts(completed, total);
  return <div {...stylex.props(xstyle)}>
    <div role={range.total > 0 ? 'progressbar' : undefined}
      aria-label={range.total > 0 ? label : undefined}
      aria-hidden={range.total === 0 || undefined}
      aria-valuemin={range.total > 0 ? 0 : undefined}
      aria-valuemax={range.total > 0 ? range.total : undefined}
      aria-valuenow={range.total > 0 ? range.completed : undefined}
      aria-valuetext={range.total > 0 ? valueText : undefined}
      {...stylex.props(styles.track)}>
      <div {...stylex.props(
        styles.fill(range.percent),
        range.completed === range.total && range.total > 0 && styles.complete,
        range.completed > 0 && styles.fillEdge,
      )} />
    </div>
  </div>;
}
