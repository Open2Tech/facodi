/** Flat, bounded progress tracks with a visible edge on both themes. */
export const progressTrackClass = 'relative min-w-0 h-2.5 w-full overflow-hidden border border-foreground bg-background';
export const progressFillClass = 'h-full transition-[width] duration-300 ease-out motion-reduce:transition-none';

export function boundedProgress(value: number | null | undefined, max: number) {
  if (typeof value !== 'number' || !Number.isFinite(value) || !Number.isFinite(max) || max <= 0) return null;
  const bounded = Math.min(max, Math.max(0, value));
  return { value: bounded, percent: bounded / max * 100 };
}
