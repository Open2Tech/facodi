import type { ComponentProps } from 'react';
import * as stylex from '@stylexjs/stylex';
import type { StyleXStyles } from '@stylexjs/stylex';
import { dimensions, spacing, timings } from '@/shared/design/constants.stylex';
import { colors } from '@/shared/design/tokens.stylex';

const styles = stylex.create({
  field: {
    display: 'flex',
    width: '100%',
    minWidth: 0,
    maxWidth: '100%',
    height: dimensions.touch,
    borderWidth: '1.5px',
    borderStyle: 'solid',
    borderColor: { default: colors.input, ':focus-visible': colors.primary },
    backgroundColor: colors.card,
    paddingInlineStart: spacing.sm,
    paddingInlineEnd: spacing.sm,
    paddingBlock: spacing.xs,
    fontSize: { default: '1rem', '@media (min-width: 768px)': '0.875rem' },
    lineHeight: { default: '1.5rem', '@media (min-width: 768px)': '1.25rem' },
    outlineStyle: 'solid',
    outlineWidth: '1px',
    outlineOffset: 0,
    outlineColor: { default: colors.controlOutline, ':focus-visible': 'transparent' },
    boxShadow: { default: 'none', ':focus-visible': `0 0 0 2px ${colors.background}, 0 0 0 4px ${colors.ring}` },
    cursor: { default: null, ':disabled': 'not-allowed' },
    opacity: { default: 1, ':disabled': 0.5 },
    transitionProperty: 'border-color, box-shadow',
    transitionDuration: { default: timings.fast, '@media (prefers-reduced-motion: reduce)': '0s' },
    transitionTimingFunction: 'cubic-bezier(0.4, 0, 0.2, 1)',
    '::placeholder': { color: colors.mutedForeground },
    '::file-selector-button': {
      borderWidth: 0,
      backgroundColor: 'transparent',
      color: colors.foreground,
      fontSize: '0.875rem',
      lineHeight: '1.25rem',
      fontWeight: 500,
    },
  },
  prominent: {
    height: '3.5rem',
    paddingInlineStart: spacing.xxl,
    fontSize: '1rem',
    lineHeight: '1.5rem',
  },
  quiet: {
    backgroundColor: colors.background,
    borderWidth: dimensions.borderThin,
    fontSize: '0.875rem',
    lineHeight: '1.25rem',
    outlineColor: 'transparent',
  },
});

type InputProps = Omit<ComponentProps<'input'>, 'className' | 'style'> & {
  variant?: 'default' | 'prominent' | 'quiet';
  xstyle?: StyleXStyles<{ flexBasis?: string; flexGrow?: number; flexShrink?: number; fontFamily?: string }>;
};

export function Input({ variant = 'default', xstyle, ...props }: InputProps) {
  return <input {...props} {...stylex.props(styles.field, variant !== 'default' && styles[variant], xstyle)} />;
}
