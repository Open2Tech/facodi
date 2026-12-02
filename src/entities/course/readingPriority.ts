export type ReadingPriority = 'recommended' | 'complementary';

/** Priority belongs to the unit-resource relation, never to the resource globally. */
export function readReadingPriority(metadata: unknown): ReadingPriority | undefined {
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) return undefined;
  const priority = (metadata as Record<string, unknown>).editorial_priority;
  return priority === 'recommended' || priority === 'complementary' ? priority : undefined;
}

type GroupPriority = ReadingPriority | 'other';

/** Preserve server ordering within each group and leave legacy lists unchanged. */
export function groupReadingsByPriority<T extends { editorialPriority?: ReadingPriority }>(items: T[]): { priority?: GroupPriority; items: T[] }[] {
  if (!items.some(item => item.editorialPriority === 'recommended' || item.editorialPriority === 'complementary')) {
    return items.length ? [{ items }] : [];
  }
  const groups: Record<GroupPriority, T[]> = { recommended: [], complementary: [], other: [] };
  for (const item of items) {
    const priority = item.editorialPriority;
    groups[priority === 'recommended' || priority === 'complementary' ? priority : 'other'].push(item);
  }
  const priorities: GroupPriority[] = ['recommended', 'complementary', 'other'];
  return priorities.filter(priority => groups[priority].length).map(priority => ({ priority, items: groups[priority] }));
}
