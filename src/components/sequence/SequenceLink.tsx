import { useQueryClient } from '@tanstack/react-query';
import { Link, type LinkProps } from 'react-router-dom';
import { sequenceQueryOptions } from '@/features/sequences/sequenceQuery';

type Props = LinkProps & { sequenceSlug: string };

/** Prefetch the intended public sequence, preserving its contextual URL and link behavior. */
export function SequenceLink({ sequenceSlug, onFocus, onPointerDown, ...props }: Props) {
  const client = useQueryClient();
  const prefetch = () => {
    if (!sequenceSlug) return;
    void client.prefetchQuery(sequenceQueryOptions(sequenceSlug));
  };
  return <Link {...props}
    onFocus={event => { onFocus?.(event); if (!event.defaultPrevented) prefetch(); }}
    onPointerDown={event => { onPointerDown?.(event); if (!event.defaultPrevented && event.button === 0) prefetch(); }} />;
}
