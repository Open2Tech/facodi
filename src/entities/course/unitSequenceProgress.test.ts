import { describe, expect, it } from 'vitest';
import { confirmedUnitProgress } from './unitSequenceProgress';
import type { SequenceSummary, SequenceProgressSummary } from '@/entities/sequence/sequence';

const seq = (slug: string, itemCount = 5): SequenceSummary => ({
  id: slug, slug, itemCount, title: slug, description: '', language: null, unitCodes: [], cover: null,
});
const row = (slug: string, patch: Partial<SequenceProgressSummary> = {}): SequenceProgressSummary => ({
  slug, title: slug, total: 5, started: 3, completed: 2, updatedAt: '2026-11-30T00:00:00Z', ...patch,
});

describe('confirmedUnitProgress', () => {
  it('keeps only matching rows and preserves recent order', () => {
    const result = confirmedUnitProgress([seq('a'), seq('b'), seq('unseen')], [
      row('outside'), row('b'), row('a', { started: 5, completed: 5 }), row('b', { completed: 1 }),
    ]);
    expect([...result.keys()]).toEqual(['b', 'a']);
    expect(result.get('a')?.completed).toBe(5);
    expect(result.get('b')?.completed).toBe(2);
    expect(result.has('unseen')).toBe(false);
  });

  it('does not present stale totals, invalid counts or empty sequences as progress', () => {
    expect(confirmedUnitProgress([seq('stale', 6), seq('invalid'), seq('empty', 0), seq('fraction')], [
      row('stale'), row('invalid', { started: 1, completed: 2 }),
      row('empty', { total: 0, started: 0, completed: 0 }), row('fraction', { completed: 1.5 }),
    ]).size).toBe(0);
  });
});
