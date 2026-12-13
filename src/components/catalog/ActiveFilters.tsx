import { X } from 'lucide-react';
import * as stylex from '@stylexjs/stylex';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { dimensions, fonts, spacing, timings } from '@/shared/design/constants.stylex';
import { colors } from '@/shared/design/tokens.stylex';

const styles = stylex.create({
  row: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: spacing.pageGutter,
    rowGap: spacing.sm,
    marginBottom: spacing.xl,
    borderBottomWidth: dimensions.borderThin,
    borderBottomStyle: 'solid',
    borderBottomColor: colors.input,
    paddingBottom: spacing.pageGutter,
  },
  count: { fontFamily: fonts.mono, fontSize: '0.875rem', lineHeight: '1.25rem', fontVariantNumeric: 'tabular-nums' },
  list: {
    display: 'flex',
    minWidth: 0,
    maxWidth: '100%',
    width: { default: '100%', '@media (min-width: 640px)': 'auto' },
    order: { default: 1, '@media (min-width: 640px)': 0 },
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.xs,
  },
  item: { minWidth: 0, maxWidth: '100%' },
  filter: {
    display: 'inline-flex',
    minHeight: dimensions.touch,
    maxWidth: 'min(18rem, 100%)',
    alignItems: 'center',
    gap: spacing.xs,
    borderWidth: dimensions.borderThin,
    borderStyle: 'solid',
    borderColor: colors.foreground,
    backgroundColor: { default: colors.background, ':hover': colors.muted },
    paddingInline: spacing.sm,
    fontSize: '0.875rem',
    lineHeight: '1.25rem',
    textAlign: 'start',
    transitionProperty: 'background-color, border-color',
    transitionDuration: { default: timings.fast, '@media (prefers-reduced-motion: reduce)': '0s' },
    outlineStyle: { ':focus-visible': 'solid' },
    outlineColor: colors.ring,
    outlineWidth: '2px',
    outlineOffset: '2px',
  },
  label: { color: colors.mutedForeground },
  value: { minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 600 },
  icon: { width: '0.875rem', height: '0.875rem', flexShrink: 0 },
  clear: { marginInlineStart: 'auto', paddingInline: spacing.xs },
});

export interface ActiveFilter { key: string; label: string; value: string }

/**
 * Result count plus one removable chip per active URL filter, so learners see why the list
 * changed and can undo a single choice without starting over.
 */
export function ActiveFilters({ count, filters, onRemove, onReset }: {
  count?: number; filters: ActiveFilter[]; onRemove: (key: string) => void; onReset: () => void;
}) {
  const { t } = useTranslation();
  if (!filters.length) return null;
  return <div {...stylex.props(styles.row)}>
    <p {...stylex.props(styles.count)} aria-live="polite" aria-atomic="true">
      {count == null ? t('common.loading') : t('catalog.results', { count })}
    </p>
    <ul {...stylex.props(styles.list)} aria-label={t('catalog.activeFilters')}>
      {filters.map(filter => <li key={filter.key} {...stylex.props(styles.item)}>
        <button type="button" onClick={() => onRemove(filter.key)} aria-label={t('catalog.removeFilter', { label: filter.label, value: filter.value })}
          {...stylex.props(styles.filter)}>
          <span {...stylex.props(styles.label)}>{filter.label}</span>
          <span {...stylex.props(styles.value)}>{filter.value}</span>
          <X {...stylex.props(styles.icon)} aria-hidden="true" />
        </button>
      </li>)}
    </ul>
    <Button type="button" variant="ghost" layout="contextual" xstyle={styles.clear} onClick={onReset}>
      {t('catalog.clearFilters')}
    </Button>
  </div>;
}
