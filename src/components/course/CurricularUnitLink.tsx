import { useQueryClient } from '@tanstack/react-query';
import { Link, type LinkProps } from 'react-router-dom';
import { unitPath } from '@/entities/course/course.paths';
import { unitQueryOptions } from '@/features/courses/queries/unitQuery';
import { unitSequenceQueryOptions } from '@/features/sequences/unitSequenceQuery';

type Props = Omit<LinkProps, 'to'> & { courseSlug: string; unitSlug: string; prefetchOnFocus?: boolean };

/** Warm the classroom on focus where enabled; request sequences only on activation. */
export function CurricularUnitLink({ courseSlug, unitSlug, prefetchOnFocus = true, onFocus, onPointerDown, onKeyDown, ...props }: Props) {
  const client = useQueryClient();
  const prefetch = () => {
    if (!courseSlug || !unitSlug) return;
    void client.prefetchQuery(unitQueryOptions(courseSlug, unitSlug));
  };
  const prefetchSequences = () => {
    if (!courseSlug || !unitSlug) return;
    void client.prefetchQuery(unitSequenceQueryOptions(client, courseSlug, unitSlug));
  };
  return <Link {...props} to={unitPath(courseSlug, unitSlug)}
    onFocus={event => { onFocus?.(event); if (!event.defaultPrevented && prefetchOnFocus) prefetch(); }}
    onPointerDown={event => {
      onPointerDown?.(event);
      if (!event.defaultPrevented && event.button === 0) {
        prefetch();
        if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) prefetchSequences();
      }
    }}
    onKeyDown={event => {
      onKeyDown?.(event);
      if (!event.defaultPrevented && event.key === 'Enter' && !event.repeat
        && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
        prefetch();
        prefetchSequences();
      }
    }} />;
}
