import { describe, expect, it } from 'vitest';
import { readEditorialStudyTarget, readUnitProgression, resolveUnitNeighbors } from '@/entities/course/unitProgression';

const base = { path_type: 'recommended_linear', study_target: 'A2', prerequisite_enforced: false, certification: false };
const mirror = (progression: unknown) => ({ metadata: { progression } });
const outline = [{ id: 'a', slug: 'base' }, { id: 'b', slug: 'business' }, { id: 'c', slug: 'technology' }];

describe('unit progression', () => {
  it('reads only non-blocking editorial progression', () => {
    expect(readUnitProgression(mirror({ ...base, recommended_previous_unit: 'base', suggested_next_unit: 'technology' }))).toEqual({ pathType: 'recommended_linear', studyTarget: 'A2', previousSlug: 'base', nextSlug: 'technology' });
    for (const value of [null, {}, [], mirror({ ...base, prerequisite_enforced: true }), mirror({ ...base, certification: true }), mirror({ ...base, study_target: '' }), mirror({ ...base, path_type: 'unknown' })]) {
      expect(readUnitProgression(value)).toBeNull();
    }
  });
  it('preserves ordered navigation for legacy units', () => {
    expect(resolveUnitNeighbors(outline, 'b', null)).toEqual({ previous: outline[0], next: outline[2] });
    expect(resolveUnitNeighbors(outline, 'missing', null)).toEqual({ previous: null, next: null });
  });
  it('resolves explicit links only within the visible course', () => {
    const progression = readUnitProgression(mirror({ ...base, recommended_previous_unit: 'base', suggested_next_unit: 'unpublished' }));
    expect(resolveUnitNeighbors(outline, 'b', progression)).toEqual({ previous: outline[0], next: null });
    const self = readUnitProgression(mirror({ ...base, suggested_next_unit: 'business' }));
    expect(resolveUnitNeighbors(outline, 'b', self)).toEqual({ previous: null, next: null });
  });
  it('allows independent specializations with a shared recommended base', () => {
    const progression = readUnitProgression(mirror({ ...base, path_type: 'flexible_specialization', recommended_previous_unit: 'base', suggested_next_unit: 'technology' }));
    expect(resolveUnitNeighbors(outline, 'c', progression)).toEqual({ previous: outline[0], next: null });
    expect(resolveUnitNeighbors(outline, 'a', readUnitProgression(mirror({ ...base, path_type: 'flexible_specialization' })))).toEqual({ previous: null, next: null });
  });
});

describe('editorial study targets', () => {
  it('preserves the published target and its qualifiers', () => {
    expect(readEditorialStudyTarget({ study_level: ' B1–B2 (objetivo) ' })).toBe('B1–B2 (objetivo)');
    expect(readEditorialStudyTarget({ study_level: 'Iniciação' })).toBe('Iniciação');
  });
  it('does not infer targets from legacy or malformed metadata', () => {
    for (const metadata of [undefined, null, [], {}, { level: 'A2' }, { study_level: 2 }, { study_level: ' ' }]) {
      expect(readEditorialStudyTarget(metadata)).toBeNull();
    }
  });
});
