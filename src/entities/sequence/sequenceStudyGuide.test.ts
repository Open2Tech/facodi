import { describe, expect, it } from 'vitest';
import { readSequenceStudyGuide } from './sequenceStudyGuide';

describe('readSequenceStudyGuide', () => {
  it('preserves established guide goals and topics while adding learning design activities', () => {
    expect(readSequenceStudyGuide({
      editorial_study_guide_v1: { goals: [' Existing goal '], topics: ['Topic'] },
      facodi_learning_design: { learning_objectives: ['New goal'], suggested_activity: ' Practice ', self_assessment_criteria: 'Review' },
    })).toEqual({ goals: ['Existing goal'], topics: ['Topic'], activity: 'Practice', criteria: 'Review' });
  });

  it('shows learning-design objectives if the legacy guide has none', () => {
    expect(readSequenceStudyGuide({
      editorial_study_guide_v1: { goals: [], topics: ['Topic'] },
      facodi_learning_design: { learning_objectives: ['Goal', null, ' Goal ', ''], suggested_activity: 'Practice' },
    })).toEqual({ goals: ['Goal'], topics: ['Topic'], activity: 'Practice', criteria: '' });
  });

  it('supports older previous objectives and activity-only designs', () => {
    expect(readSequenceStudyGuide({ facodi_learning_design: { previous_objectives: ['Goal'] } }).goals).toEqual(['Goal']);
    expect(readSequenceStudyGuide({ facodi_learning_design: { suggested_activity: 'Practice' } })).toEqual({
      goals: [], topics: [], activity: 'Practice', criteria: '',
    });
  });

  it('ignores malformed and missing metadata', () => {
    for (const metadata of [null, [], 42, { editorial_study_guide_v1: [], facodi_learning_design: { suggested_activity: {}, self_assessment_criteria: 42, learning_objectives: [false, null] } }]) {
      expect(readSequenceStudyGuide(metadata)).toEqual({ goals: [], topics: [], activity: '', criteria: '' });
    }
  });
});
