import * as stylex from '@stylexjs/stylex';
import { dimensions } from '@/shared/design/constants.stylex';
import { colors } from '@/shared/design/tokens.stylex';

const styles = stylex.create({
  rule: {
    width: '100%',
    height: dimensions.borderThin,
    flexShrink: 0,
    borderWidth: 0,
    backgroundColor: colors.border,
  },
  fill: {
    width: 'auto',
    minWidth: 0,
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: '0%',
  },
});

export function Separator({ layout = 'block' }: { layout?: 'block' | 'fill' }) {
  return <hr aria-hidden="true" {...stylex.props(styles.rule, layout === 'fill' && styles.fill)} />;
}
