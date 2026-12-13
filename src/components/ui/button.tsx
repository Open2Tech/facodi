import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import * as stylex from '@stylexjs/stylex';
import type { StyleXStyles } from '@stylexjs/stylex';

import { cn } from "@/lib/utils";
import { dimensions, shadows, spacing, timings } from '@/shared/design/constants.stylex';
import { colors } from '@/shared/design/tokens.stylex';

const styles = stylex.create({
  base: {
    alignItems: 'center',
    borderStyle: 'solid',
    borderWidth: '1.5px',
    cursor: { default: 'pointer', ':disabled': 'not-allowed' },
    display: 'inline-flex',
    fontSize: '0.75rem',
    fontWeight: 900,
    gap: spacing.xs,
    justifyContent: 'center',
    letterSpacing: '0.1em',
    outlineColor: { default: colors.controlOutline, ':focus-visible': colors.ring },
    outlineStyle: 'solid',
    outlineWidth: { default: dimensions.borderThin, ':focus-visible': '2px' },
    outlineOffset: { default: 0, ':focus-visible': '2px' },
    opacity: { default: 1, ':disabled': 0.5 },
    textTransform: 'uppercase',
    transitionDuration: { default: timings.fast, '@media (prefers-reduced-motion: reduce)': '0s' },
    transitionProperty: 'background-color, border-color, color, box-shadow, filter, transform',
    whiteSpace: 'nowrap',
    pointerEvents: { ':disabled': 'none' },
  },
  default: {
    backgroundColor: { default: colors.primary, ':hover': colors.primaryHover },
    borderColor: colors.foreground,
    boxShadow: {
      default: shadows.control,
      ':hover': shadows.panel,
      ':focus-visible': `0 0 0 2px ${colors.background}, 0 0 0 4px ${colors.ring}, ${shadows.panel}`,
    },
    color: colors.primaryForeground,
    filter: { ':active': 'brightness(0.95)' },
  },
  destructive: {
    backgroundColor: { default: 'transparent', ':hover': colors.destructive },
    borderColor: colors.destructive,
    boxShadow: { default: shadows.control, ':hover': shadows.panel },
    color: { default: colors.destructive, ':hover': colors.destructiveForeground },
  },
  outline: {
    backgroundColor: { default: 'transparent', ':hover': colors.primary },
    borderColor: { default: colors.foreground, ':hover': colors.primary },
    boxShadow: { default: shadows.control, ':hover': shadows.panel },
    color: { default: colors.foreground, ':hover': colors.primaryForeground },
  },
  secondary: {
    backgroundColor: { default: colors.secondary, ':hover': colors.muted },
    borderColor: colors.foreground,
    boxShadow: { default: shadows.control, ':hover': shadows.panel },
    color: colors.foreground,
  },
  ghost: {
    backgroundColor: { default: 'transparent', ':hover': colors.muted },
    borderColor: 'transparent',
    boxShadow: { ':hover': shadows.control },
    color: { default: colors.mutedForeground, ':hover': colors.foreground },
  },
  link: {
    backgroundColor: 'transparent',
    borderStyle: 'none',
    borderWidth: 0,
    color: colors.foreground,
    letterSpacing: 'normal',
    outlineStyle: { default: 'none', ':focus-visible': 'solid' },
    textDecorationLine: { default: 'none', ':hover': 'underline' },
    textUnderlineOffset: '4px',
    textTransform: 'none',
  },
  hero: {
    backgroundColor: { default: colors.primary, ':hover': colors.primaryHover },
    borderColor: colors.foreground,
    boxShadow: {
      default: shadows.panel,
      ':hover': shadows.dialog,
      ':focus-visible': `0 0 0 2px ${colors.background}, 0 0 0 4px ${colors.ring}, ${shadows.dialog}`,
    },
    color: colors.primaryForeground,
    filter: { ':active': 'brightness(0.95)' },
    fontSize: '0.75rem',
  },
  accent: {
    backgroundColor: { default: colors.primary, ':hover': colors.primaryHover },
    borderColor: colors.foreground,
    boxShadow: { default: shadows.panel, ':hover': shadows.dialog },
    color: colors.primaryForeground,
    filter: { ':active': 'brightness(0.95)' },
  },
  sizeDefault: { height: dimensions.touch, paddingBlock: spacing.xs, paddingInline: '20px' },
  sizeSm: { height: '36px', paddingInline: spacing.md, fontSize: '0.75rem' },
  sizeLg: { height: '48px', paddingInline: spacing.xl, fontSize: '1rem' },
  sizeXl: { height: '56px', paddingInline: '40px', fontSize: '1.125rem' },
  sizeIcon: { width: dimensions.touch, height: dimensions.touch },
  wrap: {
    height: 'auto',
    minHeight: dimensions.touch,
    maxWidth: '100%',
    overflowWrap: 'anywhere',
    whiteSpace: 'normal',
  },
  contextual: {
    fontSize: '0.875rem',
    lineHeight: '1.25rem',
    fontWeight: 600,
    letterSpacing: 'normal',
    paddingBlock: spacing.xs,
    paddingInline: spacing.md,
    textAlign: 'left',
    textTransform: 'none',
  },
  contextualLink: {
    justifyContent: 'flex-start',
    paddingInline: 0,
    textDecorationLine: { default: 'underline', ':hover': 'underline' },
  },
});

const variants = {
  default: styles.default,
  destructive: styles.destructive,
  outline: styles.outline,
  secondary: styles.secondary,
  ghost: styles.ghost,
  link: styles.link,
  hero: styles.hero,
  accent: styles.accent,
};

const sizes = {
  default: styles.sizeDefault,
  sm: styles.sizeSm,
  lg: styles.sizeLg,
  xl: styles.sizeXl,
  icon: styles.sizeIcon,
};

export type ButtonProps = Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'className' | 'style'> & {
  asChild?: boolean;
  variant?: keyof typeof variants;
  size?: keyof typeof sizes;
  xstyle?: StyleXStyles<{
    alignItems?: string;
    backgroundColor?: string;
    color?: string;
    display?: 'none' | 'inline-flex';
    filter?: string;
    flexDirection?: string;
    flexShrink?: number;
    fontVariantNumeric?: string;
    gap?: string | number;
    justifyContent?: string;
    marginBottom?: string;
    marginInlineStart?: string;
    marginTop?: string;
    minWidth?: string | number;
    paddingInline?: string;
    textAlign?: string;
    width?: string;
  }>;
} & (
  | { layout: 'contextual'; className?: never }
  | { layout?: 'wrap'; className?: string }
);

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'default', size = 'default', layout, xstyle, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    const appearance = stylex.props(
      styles.base,
      variants[variant],
      sizes[size],
      layout && styles.wrap,
      layout === 'contextual' && styles.contextual,
      layout === 'contextual' && variant === 'link' && styles.contextualLink,
      xstyle,
    );
    return <Comp {...props} ref={ref} style={appearance.style}
      className={cn('facodi-button', appearance.className, className)} />;
  }
);
Button.displayName = "Button";

export { Button };
