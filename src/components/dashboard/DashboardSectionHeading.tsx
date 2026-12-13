import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import * as stylex from '@stylexjs/stylex';
import { breakpoints, dimensions, spacing } from '@/shared/design/constants.stylex';
import { colors } from '@/shared/design/tokens.stylex';

const styles = stylex.create({
  row: {
    display: 'flex',
    minWidth: 0,
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: spacing.sm,
    borderBottomWidth: dimensions.borderThin,
    borderBottomStyle: 'solid',
    borderBottomColor: colors.foreground,
    paddingBottom: spacing.sm,
  },
  title: {
    display: 'flex',
    minWidth: 0,
    alignItems: 'center',
    gap: spacing.sm,
    scrollMarginTop: '7rem',
    fontSize: { default: '1.25rem', [breakpoints.small]: '1.5rem' },
    fontWeight: 600,
    letterSpacing: '-0.02em',
    overflowWrap: 'anywhere',
  },
  iconBox: {
    display: 'grid',
    width: '2.25rem',
    height: '2.25rem',
    flexShrink: 0,
    placeItems: 'center',
    borderWidth: dimensions.borderThin,
    borderStyle: 'solid',
    borderColor: colors.foreground,
    color: colors.brandInk,
  },
  pink: { backgroundColor: colors.brandPink },
  mint: { backgroundColor: colors.brandMint },
  cyan: { backgroundColor: colors.brandCyan },
  sun: { backgroundColor: colors.primary },
  orange: { backgroundColor: colors.brandOrange },
  icon: { width: '1.25rem', height: '1.25rem' },
  label: { minWidth: 0, overflowWrap: 'anywhere' },
});

const accents = {
  pink: styles.pink,
  mint: styles.mint,
  cyan: styles.cyan,
  sun: styles.sun,
  orange: styles.orange,
} as const;

export function DashboardSectionHeading({ id, title, icon: Icon, accent, aside }: {
  id: string; title: string; icon: LucideIcon; accent: keyof typeof accents; aside?: ReactNode;
}) {
  return <div {...stylex.props(styles.row)}>
    <h2 id={id} tabIndex={-1} {...stylex.props(styles.title)}>
      <span aria-hidden="true" {...stylex.props(styles.iconBox, accents[accent])}>
        <Icon {...stylex.props(styles.icon)} strokeWidth={1.75} />
      </span>
      <span {...stylex.props(styles.label)}>{title}</span>
    </h2>
    {aside}
  </div>;
}
