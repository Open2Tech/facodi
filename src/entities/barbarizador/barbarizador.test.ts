import { describe, expect, it } from 'vitest';
import { barbarizadorInput, buildRoadmap, completionCount } from './barbarizador';
const id = 'a0a00000-0000-4000-8000-000000000001';
const other = 'a0a00000-0000-4000-8000-000000000002';

describe('Barbarizador roadmaps', () => {
  it('distributes selected sequences between diagnosis and final review across calendar days', () => {
    const steps = buildRoadmap('2026-12-12', '2026-12-20', [id, other]);
    expect(steps.map(s => s.key)).toEqual(['diagnose', id, other, 'practice', 'review']);
    expect(steps.map(s => s.date)).toEqual(['2026-12-12', '2026-12-14', '2026-12-16', '2026-12-18', '2026-12-20']);
    expect(completionCount(steps, ['diagnose', id, id, 'unknown'])).toBe(2);
  });
  it('handles a same-day objective without sequences and never invents materials', () => {
    const steps = buildRoadmap('2026-12-12', '2026-12-12', []);
    expect(steps.map(s => s.key)).toEqual(['diagnose', 'practice', 'review']);
    expect(steps.every(s => s.date === '2026-12-12')).toBe(true);
  });
  it('rejects reversed deadlines, invalid dates and duplicate sequence references', () => {
    const base = { goal: ' Pass the exam ', unit_id: id, start_date: '2026-12-12', target_date: '2026-12-20', sequence_ids: [id] };
    expect(barbarizadorInput.parse(base).goal).toBe('Pass the exam');
    expect(barbarizadorInput.safeParse({ ...base, target_date: '2026-12-11' }).success).toBe(false);
    expect(barbarizadorInput.safeParse({ ...base, target_date: '2026-02-31' }).success).toBe(false);
    expect(barbarizadorInput.safeParse({ ...base, sequence_ids: [id, id] }).success).toBe(false);
  });
});
