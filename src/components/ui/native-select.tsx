import type { ComponentProps } from 'react';
import * as stylex from '@stylexjs/stylex';
import type { StyleXStyles } from '@stylexjs/stylex';
import { dimensions, spacing, timings } from '@/shared/design/constants.stylex';
import { colors } from '@/shared/design/tokens.stylex';

const styles = stylex.create({
  field: {
    width: '100%',
    minWidth: 0,
    maxWidth: '100%',
    height: dimensions.touch,
    borderWidth: dimensions.borderThin,
    borderStyle: 'solid',
    borderColor: { default: colors.input, ':focus-visible': colors.primary },
    borderRadius: 0,
    backgroundColor: colors.background,
    color: colors.foreground,
    accentColor: colors.primary,
    paddingInline: spacing.sm,
    fontFamily: 'inherit',
    fontSize: '0.875rem',
    lineHeight: '1.25rem',
    outlineStyle: 'none',
    boxShadow: { default: 'none', ':focus-visible': `0 0 0 2px ${colors.background}, 0 0 0 4px ${colors.ring}` },
    cursor: { default: 'pointer', ':disabled': 'not-allowed' },
    opacity: { default: 1, ':disabled': 0.5 },
    transitionProperty: 'border-color, box-shadow',
    transitionDuration: { default: timings.fast, '@media (prefers-reduced-motion: reduce)': '0s' },
    transitionTimingFunction: 'cubic-bezier(0.4, 0, 0.2, 1)',
  },
});

type NativeSelectProps = Omit<ComponentProps<'select'>, 'className' | 'style'> & {
  xstyle?: StyleXStyles<{ width?: string; marginTop?: string; paddingInline?: string; flexBasis?: string; flexGrow?: number }>;
};

/** The single native select: 44px target, square geometry and the shared field focus ring. */
export function NativeSelect({ xstyle, ...props }: NativeSelectProps) {
  return <select {...props} {...stylex.props(styles.field, xstyle)} />;
}
