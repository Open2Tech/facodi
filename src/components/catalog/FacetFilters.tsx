import { Check } from 'lucide-react';
import * as stylex from '@stylexjs/stylex';
import { dimensions, fonts, spacing, timings } from '@/shared/design/constants.stylex';
import { colors } from '@/shared/design/tokens.stylex';

const styles = stylex.create({
  fieldset: { minWidth: 0 },
  legend: { marginBottom: spacing.sm, fontSize: '0.875rem', lineHeight: '1.25rem', fontWeight: 600 },
  choices: { display: 'flex', flexWrap: 'wrap', gap: spacing.xs },
  scroll: {
    flexWrap: { default: 'nowrap', '@media (min-width: 640px)': 'wrap' },
    marginInline: { default: '-20px', '@media (min-width: 640px)': 0 },
    paddingInline: { default: spacing.pageGutter, '@media (min-width: 640px)': 0 },
    paddingBlock: spacing.xxs,
    overflowX: { default: 'auto', '@media (min-width: 640px)': 'visible' },
    scrollPaddingInline: spacing.pageGutter,
    scrollbarWidth: 'thin',
  },
  choice: {
    display: 'inline-flex',
    minHeight: dimensions.touch,
    flexShrink: 0,
    alignItems: 'center',
    gap: spacing.xs,
    whiteSpace: 'nowrap',
    borderWidth: dimensions.borderThin,
    borderStyle: 'solid',
    borderColor: { default: colors.input, ':hover': colors.foreground },
    backgroundColor: colors.background,
    paddingInline: spacing.sm,
    fontSize: '0.875rem',
    lineHeight: '1.25rem',
    transitionProperty: 'background-color, border-color, color',
    transitionDuration: { default: timings.fast, '@media (prefers-reduced-motion: reduce)': '0s' },
    outlineStyle: { ':focus-visible': 'solid' },
    outlineColor: colors.ring,
    outlineWidth: '2px',
    outlineOffset: '2px',
  },
  selected: { borderColor: colors.foreground, backgroundColor: colors.primary, color: colors.primaryForeground },
  icon: { width: '0.875rem', height: '0.875rem' },
  count: { fontFamily: fonts.mono, fontSize: '0.75rem', lineHeight: '1rem', fontVariantNumeric: 'tabular-nums', color: colors.mutedForeground },
  selectedCount: { color: colors.primaryForeground },
});

export interface Facet { value: string; label: string; count: number }

/**
 * A single-choice chip group; selecting the active chip clears it.
 * `scroll` keeps long groups on one swipeable row below `sm` instead of stacking several rows.
 */
export function FacetGroup({ title, options, value, onChange, allLabel, allCount, scroll = false }: {
  title: string; options: Facet[]; value: string; onChange: (value: string) => void;
  allLabel?: string; allCount?: number; scroll?: boolean;
}) {
  const choices = allLabel ? [{ value: '', label: allLabel, count: allCount ?? options.reduce((sum, option) => sum + option.count, 0) }, ...options] : options;
  if (!choices.length) return null;
  return <fieldset {...stylex.props(styles.fieldset)}>
    <legend {...stylex.props(styles.legend)}>{title}</legend>
    <div {...stylex.props(styles.choices, scroll && styles.scroll)}>
      {choices.map(option => {
        const active = option.value === value;
        return <button key={option.value} type="button" aria-pressed={active} onClick={() => onChange(active ? '' : option.value)}
          {...stylex.props(styles.choice, active && styles.selected)}>
          {active && <Check {...stylex.props(styles.icon)} aria-hidden="true" />}
          <span>{option.label}</span>
          <span {...stylex.props(styles.count, active && styles.selectedCount)}>{option.count}</span>
        </button>;
      })}
    </div>
  </fieldset>;
}
