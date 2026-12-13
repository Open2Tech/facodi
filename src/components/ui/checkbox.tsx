import type { ComponentPropsWithRef } from "react";
import * as CheckboxPrimitive from "@radix-ui/react-checkbox";
import * as stylex from "@stylexjs/stylex";
import { Check } from "lucide-react";
import { dimensions, radii, spacing } from "@/shared/design/constants.stylex";
import { colors } from "@/shared/design/tokens.stylex";

const styles = stylex.create({
  root: {
    backgroundColor: { default: 'transparent', ':is([data-state="checked"])': colors.primary },
    borderColor: colors.primary,
    borderStyle: 'solid',
    borderWidth: dimensions.borderThin,
    borderRadius: radii.small,
    color: { default: 'inherit', ':is([data-state="checked"])': colors.primaryForeground },
    flexShrink: 0,
    width: spacing.md,
    height: spacing.md,
    outlineColor: { default: null, ':focus-visible': colors.ring },
    outlineStyle: { default: null, ':focus-visible': 'solid' },
    outlineWidth: { default: null, ':focus-visible': '2px' },
    outlineOffset: { default: null, ':focus-visible': '2px' },
    cursor: { default: null, ':disabled': 'not-allowed' },
    opacity: { default: 1, ':disabled': 0.5 },
  },
  aligned: { width: '20px', height: '20px', marginTop: spacing.xxs },
  preference: {
    width: '20px', height: '20px', marginTop: '2px',
    borderRadius: radii.none, borderColor: colors.foreground,
  },
  indicator: { display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'currentColor' },
  icon: { width: spacing.md, height: spacing.md },
  smallIcon: { width: '14px', height: '14px' },
});

type CheckboxProps = Omit<ComponentPropsWithRef<typeof CheckboxPrimitive.Root>, 'asChild' | 'children' | 'className' | 'style'> & {
  variant?: 'default' | 'aligned' | 'preference';
};

export function Checkbox({ variant = 'default', ...props }: CheckboxProps) {
  return <CheckboxPrimitive.Root {...props} {...stylex.props(
    styles.root,
    variant !== 'default' && styles[variant],
  )}>
    <CheckboxPrimitive.Indicator {...stylex.props(styles.indicator)}>
      <Check aria-hidden="true" {...stylex.props(styles.icon, variant === 'preference' && styles.smallIcon)} />
    </CheckboxPrimitive.Indicator>
  </CheckboxPrimitive.Root>;
}
