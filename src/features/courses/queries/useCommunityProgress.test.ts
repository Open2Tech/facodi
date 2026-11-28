import { describe, expect, it } from 'vitest';
import { pathwayProgressSummary, type PathwayProgressRow } from './useCommunityProgress';

const row = (module_id: string, status: string): PathwayProgressRow => ({
  module_id, status, completed_at: status === 'completed' ? '2026-11-28T12:00:00Z' : null, updated_at: '2026-11-28T12:00:00Z',
});

describe('community pathway progress', () => {
  it('distinguishes opened lessons from completed lessons and ignores unrelated rows', () => {
    const result = pathwayProgressSummary(['a', 'b', 'c'], [row('a', 'completed'), row('b', 'in_progress'), row('other', 'completed')]);
    expect(result.completed).toBe(1);
    expect(result.started).toBe(2);
    expect(result.nextLesson).toBe(2);
  });
  it('resumes at the first unfinished lesson and reports no next lesson when complete', () => {
    expect(pathwayProgressSummary(['a', 'b'], []).nextLesson).toBe(1);
    expect(pathwayProgressSummary(['a', 'b'], [row('a', 'completed'), row('b', 'completed')]).nextLesson).toBeNull();
    expect(pathwayProgressSummary([], []).nextLesson).toBeNull();
  });
  it('allows a completed lesson to be reopened', () => {
    const result = pathwayProgressSummary(['a', 'b'], [row('a', 'in_progress'), row('b', 'completed')]);
    expect(result.completed).toBe(1);
    expect(result.nextLesson).toBe(1);
  });
});
