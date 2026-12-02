import { describe, expect, it } from 'vitest';
import { readOutcomePractice } from '@/entities/course/outcomePractice';

const metadata = {
  assessment_is_optional: true,
  official_learning_outcome: false,
  assessment_reference_title: ' Original practice ',
  assessment_reference_url: 'https://example.org/practice',
  assessment_activity_guidance: ' Use the original feedback. ',
};

describe('readOutcomePractice', () => {
  it('reads an optional editorial practice reference', () => {
    expect(readOutcomePractice(metadata)).toEqual({
      title: 'Original practice', href: 'https://example.org/practice', guidance: 'Use the original feedback.',
    });
  });
  it('preserves older outcomes and rejects incomplete or untrusted references', () => {
    for (const value of [undefined, null, [], {}, { ...metadata, assessment_is_optional: false },
      { ...metadata, official_learning_outcome: true }, { ...metadata, assessment_reference_title: ' ' },
      { ...metadata, assessment_reference_url: 'javascript:alert(1)' }, { ...metadata, assessment_reference_url: 'https://user:pass@example.org/' },
      { ...metadata, assessment_reference_url: '/resources/test' }]) {
      expect(readOutcomePractice(value)).toBeNull();
    }
  });
  it('allows references without optional guidance', () => {
    expect(readOutcomePractice({ ...metadata, assessment_activity_guidance: null })?.guidance).toBeNull();
  });
});
