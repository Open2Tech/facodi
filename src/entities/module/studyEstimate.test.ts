import { describe, expect, it } from 'vitest';
import { parseStudyEstimate } from './studyEstimate';

const metadata = (estimate: unknown) => ({ source_first_assessment: { study_estimate: estimate } });

describe('parseStudyEstimate', () => {
  it('accepts a complete editorial estimate', () => {
    expect(parseStudyEstimate(metadata({ not_official: true, minutes: 45, difficulty: 'intermediate' }))).toEqual({ minutes: 45, difficulty: 'intermediate' });
  });
  it('preserves partial estimates without inventing fields', () => {
    expect(parseStudyEstimate(metadata({ not_official: true, minutes: 60 }))).toEqual({ minutes: 60 });
    expect(parseStudyEstimate(metadata({ not_official: true, difficulty: 'advanced' }))).toEqual({ difficulty: 'advanced' });
  });
  it('rejects invalid numbers, unsupported levels and unspecified provenance', () => {
    for (const minutes of [0, -5, 1.5, '30', Infinity, 1441]) {
      expect(parseStudyEstimate(metadata({ not_official: true, minutes, difficulty: 'secondary' }))).toBeNull();
    }
    expect(parseStudyEstimate(metadata({ minutes: 30, difficulty: 'beginner' }))).toBeNull();
    expect(parseStudyEstimate(metadata({ not_official: false, minutes: 30 }))).toBeNull();
    expect(parseStudyEstimate(null)).toBeNull();
    expect(parseStudyEstimate({})).toBeNull();
  });
});
