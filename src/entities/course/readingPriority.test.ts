import { describe, expect, it } from 'vitest';
import { groupReadingsByPriority, readReadingPriority, type ReadingPriority } from '@/entities/course/readingPriority';

describe('readReadingPriority', () => {
  it('only accepts explicit editorial priorities', () => {
    expect(readReadingPriority({ editorial_priority: 'recommended' })).toBe('recommended');
    expect(readReadingPriority({ editorial_priority: 'complementary' })).toBe('complementary');
    for (const metadata of [null, undefined, [], {}, 'recommended', { editorial_priority: 'required' }]) {
      expect(readReadingPriority(metadata)).toBeUndefined();
    }
  });
});

describe('groupReadingsByPriority', () => {
  it('keeps the existing presentation for unclassified lists', () => {
    const items = [{ id: 'a', editorialPriority: undefined }, { id: 'b' }];
    expect(groupReadingsByPriority(items)).toEqual([{ items }]);
    expect(groupReadingsByPriority([])).toEqual([]);
  });
  it('groups classified resources without hiding legacy items or changing relative order', () => {
    const items: { id: string; editorialPriority?: ReadingPriority }[] = [
      { id: 'c', editorialPriority: 'complementary' }, { id: 'r1', editorialPriority: 'recommended' },
      { id: 'old' }, { id: 'r2', editorialPriority: 'recommended' }, { id: 'c2', editorialPriority: 'complementary' },
    ];
    expect(groupReadingsByPriority(items)).toEqual([
      { priority: 'recommended', items: [items[1], items[3]] },
      { priority: 'complementary', items: [items[0], items[4]] },
      { priority: 'other', items: [items[2]] },
    ]);
    expect(items.map(item => item.id)).toEqual(['c', 'r1', 'old', 'r2', 'c2']);
  });
  it('omits empty groups', () => {
    const items = [{ editorialPriority: 'recommended' as const }];
    expect(groupReadingsByPriority(items)).toEqual([{ priority: 'recommended', items }]);
  });
});
