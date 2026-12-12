import * as stylex from '@stylexjs/stylex';
import { useTranslation } from 'react-i18next';
import { CountProgressTrack, normalizeCounts } from '@/components/ui/CountProgressTrack';
import { breakpoints, fonts, spacing } from '@/shared/design/constants.stylex';
import { colors } from '@/shared/design/tokens.stylex';

const styles = stylex.create({
  count: {
    fontWeight: 500,
  },
  percent: {
    color: colors.mutedForeground,
    fontFamily: fonts.mono,
    fontVariantNumeric: 'tabular-nums',
  },
  summary: {
    alignItems: 'baseline',
    columnGap: {
      default: spacing.xs,
      [breakpoints.medium]: spacing.sm,
    },
    display: 'flex',
    flexWrap: 'wrap',
    fontSize: 14,
    justifyContent: 'space-between',
    minWidth: 0,
    rowGap: spacing.xxs,
  },
  track: {
    marginTop: spacing.xs,
  },
});

/** Square progress track; the visible text carries the numbers, the bar only illustrates them. */
export function SequenceProgress({ completed, total, label, className }: { completed: number; total: number; label: string; className?: string }) {
  const { t } = useTranslation();
  const { total: safeTotal, completed: safeCompleted, percent } = normalizeCounts(completed, total);
  const count = t('sequences.progressCount', { completed: safeCompleted, total: safeTotal });
  return <div className={className}>
    <div {...stylex.props(styles.summary)}>
      <span {...stylex.props(styles.count)}>{count}</span>
      <span {...stylex.props(styles.percent)}>{percent}%</span>
    </div>
    <div {...stylex.props(styles.track)}>
      <CountProgressTrack completed={safeCompleted} total={safeTotal} label={label} valueText={count} />
    </div>
  </div>;
}
