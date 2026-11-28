import { describe, expect, it } from 'vitest';
import { summarizeReview } from './useCommunityReviewResults';

describe('summarizeReview', () => {
  it('records only missed module IDs and first-attempt counts in lesson order', () => {
    expect(summarizeReview(['a', 'b', 'c'], { a: false, b: true, c: false, other: true })).toEqual({
      question_count: 3, correct_count: 1, missed_module_ids: ['a', 'c'],
    });
  });
  it('does not save partial, duplicate or empty sessions', () => {
    expect(summarizeReview(['a', 'b'], { a: true })).toBeNull();
    expect(summarizeReview(['a', 'a'], { a: true })).toBeNull();
    expect(summarizeReview([], {})).toBeNull();
  });
});
