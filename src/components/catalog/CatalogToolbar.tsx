import type { ReactNode } from 'react';
import * as stylex from '@stylexjs/stylex';
import { useTranslation } from 'react-i18next';
import { SearchInput } from '@/components/catalog/SearchInput';
import { dimensions, fonts, spacing } from '@/shared/design/constants.stylex';
import { colors } from '@/shared/design/tokens.stylex';

const styles = stylex.create({
  toolbar: {
    display: 'flex',
    flexDirection: { default: 'column', '@media (min-width: 640px)': 'row' },
    gap: spacing.pageGutter,
    marginBottom: spacing.xl,
    marginTop: '2.25rem',
    borderTopWidth: dimensions.borderThin,
    borderTopStyle: 'solid',
    borderTopColor: colors.input,
    paddingTop: spacing.pageGutter,
  },
  field: { display: 'flex', minWidth: 0, flexDirection: 'column', gap: spacing.xs, fontSize: '0.875rem', lineHeight: '1.25rem', fontWeight: 500 },
  search: { flexGrow: 1, flexShrink: 1, flexBasis: '0%' },
  select: {
    height: dimensions.touch,
    width: { default: '100%', '@media (min-width: 640px)': '12rem' },
    minWidth: 0,
    maxWidth: '100%',
    borderWidth: dimensions.borderThin,
    borderStyle: 'solid',
    borderColor: colors.input,
    backgroundColor: colors.background,
    paddingInline: spacing.sm,
    fontSize: '0.875rem',
    lineHeight: '1.25rem',
    cursor: { ':disabled': 'not-allowed' },
    opacity: { ':disabled': 0.5 },
    outlineStyle: { ':focus-visible': 'solid' },
    outlineColor: colors.ring,
    outlineWidth: '2px',
    outlineOffset: '2px',
  },
  header: {
    display: 'grid',
    gap: spacing.lg,
    borderTopWidth: '4px',
    borderTopStyle: 'solid',
    paddingTop: spacing.lg,
    gridTemplateColumns: { default: 'minmax(0, 1fr)', '@media (min-width: 1024px)': 'minmax(0, 1fr) auto' },
    alignItems: { '@media (min-width: 1024px)': 'end' },
  },
  text: { minWidth: 0 },
  title: {
    maxWidth: '48rem',
    overflowWrap: 'break-word',
    fontSize: { default: '2.25rem', '@media (min-width: 640px)': '3rem' },
    fontWeight: 600,
    lineHeight: { default: '2.5rem', '@media (min-width: 640px)': 1 },
    letterSpacing: '-0.03em',
  },
  description: { marginTop: spacing.md, maxWidth: '65ch', fontSize: '1.125rem', lineHeight: '1.75rem', color: colors.mutedForeground },
  actions: {
    display: 'flex',
    minWidth: 0,
    maxWidth: { default: '100%', '@media (min-width: 1024px)': '24rem' },
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.sm,
    justifyContent: { '@media (min-width: 1024px)': 'flex-end' },
  },
  count: {
    width: 'fit-content',
    maxWidth: '100%',
    overflowWrap: 'break-word',
    borderWidth: dimensions.borderThin,
    borderStyle: 'solid',
    borderColor: colors.foreground,
    paddingInline: '0.875rem',
    paddingBlock: '0.375rem',
    fontFamily: fonts.mono,
    fontSize: '0.875rem',
    lineHeight: '1.25rem',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    color: colors.brandInk,
  },
  courseRule: { borderTopColor: colors.primary },
  unitRule: { borderTopColor: colors.brandOrange },
  sequenceRule: { borderTopColor: colors.brandPink },
  resourceRule: { borderTopColor: colors.brandMint },
  courseCount: { backgroundColor: colors.primary },
  unitCount: { backgroundColor: colors.brandOrange },
  sequenceCount: { backgroundColor: colors.brandPink },
  resourceCount: { backgroundColor: colors.brandMint },
});

export const LANGUAGES = [['pt', 'Português'], ['en', 'English'], ['es', 'Español'], ['fr', 'Français']] as const;

const accents = {
  courses: { rule: styles.courseRule, count: styles.courseCount },
  units: { rule: styles.unitRule, count: styles.unitCount },
  sequences: { rule: styles.sequenceRule, count: styles.sequenceCount },
  resources: { rule: styles.resourceRule, count: styles.resourceCount },
};

export type CatalogAccent = keyof typeof accents;

export function CatalogToolbar({ search, language, onFilter, withLanguage = true, searchLabel, searchPlaceholder, searchId }: {
  search: string; language: string; onFilter: (key: 'search' | 'language', value: string) => void; withLanguage?: boolean;
  searchLabel?: string; searchPlaceholder?: string; searchId?: string;
}) {
  const { t } = useTranslation();
  return <div {...stylex.props(styles.toolbar)}>
    <label {...stylex.props(styles.field, styles.search)}><span>{searchLabel ?? t('catalog.search')}</span>
      <SearchInput id={searchId} value={search} onSearch={value => onFilter('search', value)} placeholder={searchPlaceholder ?? t('catalog.searchPlaceholder')} />
    </label>
    {withLanguage && <label {...stylex.props(styles.field)}><span>{t('common.language')}</span>
      <select {...stylex.props(styles.select)} value={language} onChange={e => onFilter('language', e.target.value)}>
        <option value="">{t('catalog.allLanguages')}</option>
        {!['', ...LANGUAGES.map(([code]) => code)].includes(language) && <option value={language}>{language}</option>}
        {LANGUAGES.map(([code, label]) => <option key={code} value={code}>{label}</option>)}
      </select>
    </label>}
  </div>;
}

export function CatalogHeader({ title, description, total, accent = 'courses', action }: {
  title: string; description: string; total?: number; accent?: CatalogAccent; action?: ReactNode;
}) {
  const { t } = useTranslation();
  const accentStyle = accents[accent];
  return <header {...stylex.props(styles.header, accentStyle.rule)}>
    <div {...stylex.props(styles.text)}><h1 {...stylex.props(styles.title)}>{title}</h1>
      <p {...stylex.props(styles.description)}>{description}</p></div>
    {(total != null || action) && <div {...stylex.props(styles.actions)}>
      {total != null && <p {...stylex.props(styles.count, accentStyle.count)}>{t('catalog.count', { count: total })}</p>}
      {action}
    </div>}
  </header>;
}
