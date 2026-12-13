import * as stylex from '@stylexjs/stylex';
import { spacing } from '@/shared/design/constants.stylex';
import { colors } from '@/shared/design/tokens.stylex';

const styles = stylex.create({
  rule: {
    display: 'grid',
    gridAutoFlow: 'column',
    gridAutoColumns: 'minmax(0, 1fr)',
    height: spacing.xxs,
  },
  footer: { height: '6px' },
  sun: { backgroundColor: colors.primary },
  orange: { backgroundColor: colors.brandOrange },
  pink: { backgroundColor: colors.brandPink },
  cyan: { backgroundColor: colors.brandCyan },
  mint: { backgroundColor: colors.brandMint },
  coral: { backgroundColor: colors.brandCoral },
});

const markers = ['sun', 'orange', 'pink', 'cyan', 'mint', 'coral'] as const;

export function BrandRule({ variant }: { variant: 'header' | 'footer' }) {
  return <div aria-hidden="true" {...stylex.props(styles.rule, variant === 'footer' && styles.footer)}>
    {markers.map(marker => <span key={marker} {...stylex.props(styles[marker])} />)}
  </div>;
}
