import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import * as stylex from '@stylexjs/stylex';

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
    outlineColor: colors.controlOutline,
    outlineStyle: { default: 'solid', ':focus-visible': 'none' },
    outlineWidth: dimensions.borderThin,
    outlineOffset: 0,
    opacity: { default: 1, ':disabled': 0.5 },
    textTransform: 'uppercase',
    transitionDuration: { default: timings.fast, '@media (prefers-reduced-motion: reduce)': '0s' },
    transitionProperty: 'background-color, border-color, color, box-shadow, filter, transform',
    whiteSpace: 'nowrap',
    boxShadow: { ':focus-visible': `0 0 0 2px ${colors.background}, 0 0 0 4px ${colors.ring}` },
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
    outlineStyle: { ':focus-visible': 'none' },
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
  sizeDefault: { height: '44px', paddingBlock: spacing.xs, paddingInline: '20px' },
  sizeSm: { height: '36px', paddingInline: spacing.md, fontSize: '0.75rem' },
  sizeLg: { height: '48px', paddingInline: spacing.xl, fontSize: '1rem' },
  sizeXl: { height: '56px', paddingInline: '40px', fontSize: '1.125rem' },
  sizeIcon: { width: '44px', height: '44px' },
});

type ButtonVariant = 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link' | 'hero' | 'accent';
type ButtonSize = 'default' | 'sm' | 'lg' | 'xl' | 'icon';

const variantClasses = {
  default: stylex.props(styles.default).className,
  destructive: stylex.props(styles.destructive).className,
  outline: stylex.props(styles.outline).className,
  secondary: stylex.props(styles.secondary).className,
  ghost: stylex.props(styles.ghost).className,
  link: stylex.props(styles.link).className,
  hero: stylex.props(styles.hero).className,
  accent: stylex.props(styles.accent).className,
};

const sizeClasses = {
  default: stylex.props(styles.sizeDefault).className,
  sm: stylex.props(styles.sizeSm).className,
  lg: stylex.props(styles.sizeLg).className,
  xl: stylex.props(styles.sizeXl).className,
  icon: stylex.props(styles.sizeIcon).className,
};

type ButtonAppearance = {
  variant?: ButtonVariant | null;
  size?: ButtonSize | null;
};

function buttonStyleClass({ variant = 'default', size = 'default' }: ButtonAppearance = {}) {
  return cn(
    stylex.props(styles.base).className,
    '[&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
    variant && variantClasses[variant],
    size && sizeClasses[size],
  );
}

function buttonVariants({ variant = 'default', size = 'default', className }: ButtonAppearance & { className?: string } = {}) {
  return cn(buttonStyleClass({ variant, size }), className);
}

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    ButtonAppearance {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return <Comp className={buttonVariants({ variant, size, className })} ref={ref} {...props} />;
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
