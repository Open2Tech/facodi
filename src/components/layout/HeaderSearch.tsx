import * as stylex from '@stylexjs/stylex';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Search } from 'lucide-react';
import { dimensions, spacing, timings } from '@/shared/design/constants.stylex';
import { colors } from '@/shared/design/tokens.stylex';

const styles = stylex.create({
  form: { display: 'flex', width: '100%' },
  field: {
    flexGrow: 1,
    flexBasis: '0%',
    minWidth: 0,
    height: dimensions.touch,
    borderWidth: dimensions.borderThin,
    borderStyle: 'solid',
    borderColor: colors.foreground,
    backgroundColor: colors.background,
    paddingInline: spacing.md,
    fontSize: '1rem',
    lineHeight: '1.5rem',
    boxShadow: { ':focus-visible': `inset 0 0 0 2px ${colors.ring}` },
    outline: { ':focus-visible': '2px solid transparent' },
    outlineOffset: { ':focus-visible': '2px' },
    '::placeholder': { color: colors.mutedForeground },
  },
  submit: {
    display: 'grid',
    placeItems: 'center',
    width: dimensions.touch,
    flexShrink: 0,
    borderWidth: dimensions.borderThin,
    borderInlineStartWidth: 0,
    borderStyle: 'solid',
    borderColor: colors.foreground,
    backgroundColor: { default: colors.primary, ':hover': colors.primaryHover },
    color: colors.primaryForeground,
    transitionProperty: 'background-color',
    transitionDuration: { default: timings.fast, '@media (prefers-reduced-motion: reduce)': '0s' },
    boxShadow: { ':focus-visible': `0 0 0 2px ${colors.background}, 0 0 0 4px ${colors.ring}` },
    outline: { ':focus-visible': '2px solid transparent' },
    outlineOffset: { ':focus-visible': '2px' },
  },
});

/** Library search available from every page; results open in /resources like the home search. */
export function HeaderSearch({ autoFocus, onSubmitted }: { autoFocus?: boolean; onSubmitted?: () => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [value, setValue] = useState('');
  return <form role="search" {...stylex.props(styles.form)} onSubmit={event => {
    event.preventDefault();
    const term = value.trim();
    navigate(term ? `/resources?search=${encodeURIComponent(term)}` : '/resources');
    setValue('');
    onSubmitted?.();
  }}>
    <input type="search" aria-label={t('resourceExplorer.searchLabel')} autoFocus={autoFocus} value={value} onChange={event => setValue(event.target.value)}
      placeholder={t('resourceExplorer.searchPlaceholder')}
      {...stylex.props(styles.field)} />
    <button type="submit" aria-label={t('home.searchButton')} {...stylex.props(styles.submit)}>
      <Search size={20} aria-hidden="true" />
    </button>
  </form>;
}
