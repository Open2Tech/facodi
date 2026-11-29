import { useQueryClient } from '@tanstack/react-query';
import { Link, type LinkProps } from 'react-router-dom';
import { unitPath } from '@/entities/course/course.paths';
import { unitQueryOptions } from '@/features/courses/queries/unitQuery';

type Props = Omit<LinkProps, 'to'> & { courseSlug: string; unitSlug: string };

/** Warm the selected classroom on keyboard focus or pointer press, never on list mount or hover. */
export function CurricularUnitLink({ courseSlug, unitSlug, onFocus, onPointerDown, ...props }: Props) {
  const client = useQueryClient();
  const prefetch = () => {
    if (!courseSlug || !unitSlug) return;
    void client.prefetchQuery(unitQueryOptions(courseSlug, unitSlug));
  };
  return <Link {...props} to={unitPath(courseSlug, unitSlug)}
    onFocus={event => { onFocus?.(event); if (!event.defaultPrevented) prefetch(); }}
    onPointerDown={event => { onPointerDown?.(event); if (!event.defaultPrevented && event.button === 0) prefetch(); }} />;
}
