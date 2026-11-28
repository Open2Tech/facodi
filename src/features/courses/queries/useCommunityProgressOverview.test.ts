import { describe, expect, it } from 'vitest';
import { summarizeCommunityProgress } from './useCommunityProgressOverview';

describe('community progress overview', () => {
  it('counts only active module relations and resumes in outline order', () => {
    const relations = [
      { parent_object_id: 'course', child_object_id: 'b', position: 2 },
      { parent_object_id: 'course', child_object_id: 'a', position: 1 },
      { parent_object_id: 'course', child_object_id: 'b', position: 2 },
      { parent_object_id: 'course', child_object_id: 'hidden', position: 3 },
      { parent_object_id: 'other', child_object_id: 'c', position: 1 },
    ];
    const result = summarizeCommunityProgress(relations, new Set(['a', 'b', 'c']), [
      { module_id: 'a', status: 'completed', completed_at: '2026-11-27', updated_at: '2026-11-27' },
      { module_id: 'b', status: 'in_progress', completed_at: null, updated_at: '2026-11-28' },
      { module_id: 'hidden', status: 'completed', completed_at: '2026-11-28', updated_at: '2026-11-28' },
    ]);
    expect(result.get('course')).toEqual({ total: 2, completed: 1, started: 2, nextLesson: 2, updatedAt: '2026-11-28' });
    expect(result.has('other')).toBe(false);
  });

  it('keeps finished courses visible without a resume destination', () => {
    const result = summarizeCommunityProgress(
      [{ parent_object_id: 'course', child_object_id: 'a', position: 1 }], new Set(['a']),
      [{ module_id: 'a', status: 'completed', completed_at: '2026-11-28', updated_at: '2026-11-28' }],
    );
    expect(result.get('course')?.nextLesson).toBeNull();
    expect(result.get('course')?.completed).toBe(1);
  });
});
