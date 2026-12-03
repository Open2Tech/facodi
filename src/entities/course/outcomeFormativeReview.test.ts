import { describe, expect, it } from 'vitest';
import { readOutcomeFormativeReview } from './outcomeFormativeReview';

const review = {
  scope: 'original_editorial_self_review',
  teacher_validated: false,
  official_item_solution: false,
  automated_grade: false,
  criteria: [' First ', 'Second', 'Third'],
  worked_check: ' Example ',
};
const metadata = {
  assessment_is_optional: true,
  official_learning_outcome: false,
  assessment_reference_title: 'Practice',
  assessment_reference_url: 'https://example.org/practice',
  assessment_activity_guidance_original: ' Original guidance ',
  assessment_activity_guidance: 'Original guidance Autoavaliação: First Second Third. Example',
  facodi_formative_review_v1: review,
};

describe('readOutcomeFormativeReview', () => {
  it('reads original guidance and exactly three distinct editorial criteria', () => {
    expect(readOutcomeFormativeReview(metadata)).toEqual({
      guidance: 'Original guidance', criteria: ['First', 'Second', 'Third'], workedCheck: 'Example',
    });
  });
  it('rejects malformed or legacy metadata without replacing fallback guidance', () => {
    for (const raw of [null, [], {}, { ...review, criteria: ['a', ' a ', 'b'] },
      { ...review, criteria: ['a', 'b', 3] }, { ...review, criteria: ['a', 'b', ' '] },
      { ...review, criteria: ['a', 'b'] }, { ...review, worked_check: ' ' },
      { ...review, teacher_validated: true }, { ...review, official_item_solution: true },
      { ...review, automated_grade: true }, { ...review, scope: 'other' }]) {
      expect(readOutcomeFormativeReview({ ...metadata, facodi_formative_review_v1: raw })).toBeNull();
    }
    expect(readOutcomeFormativeReview({ ...metadata, assessment_activity_guidance_original: null })).toBeNull();
    expect(readOutcomeFormativeReview({ ...metadata, assessment_reference_url: 'javascript:alert(1)' })).toBeNull();
    expect(readOutcomeFormativeReview({ ...metadata, official_learning_outcome: true })).toBeNull();
    expect(readOutcomeFormativeReview({ ...metadata, assessment_is_optional: false })).toBeNull();
  });
});
