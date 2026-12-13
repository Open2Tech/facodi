import * as stylex from '@stylexjs/stylex';
import { ArrowLeft } from 'lucide-react';
import { Link, type LinkProps } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { spacing } from '@/shared/design/constants.stylex';

const styles = stylex.create({
  link: { marginBottom: spacing.lg },
});

export function BackLink(props: Omit<LinkProps, 'className' | 'style'>) {
  return <Button asChild layout="contextual" variant="link" xstyle={styles.link}>
    <Link {...props}><ArrowLeft aria-hidden="true" />{props.children}</Link>
  </Button>;
}
