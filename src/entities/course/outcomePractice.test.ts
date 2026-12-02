import { describe, expect, it } from 'vitest';
import { readOutcomePractice, readOutcomeVideo, resolveUnitReviewPath } from '@/entities/course/outcomePractice';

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

describe('readOutcomeVideo', () => {
  const reference = { scope: 'existing_public_catalogue_association_and_title', sequence_slug: 'language-sequence', video_object_id: '79f34f55-04f9-422d-ac8b-cceeb6cba6df', video_id: '1HlZOUeP5aw', title: 'Reference lesson', source_url: 'https://www.youtube.com/watch?v=1HlZOUeP5aw' };
  const sequences = new Set(['language-sequence']);
  const outcome = { ...metadata, assessment_video_reference: reference };
  it('links an optional reference to the correct reader item within the UC', () => {
    expect(readOutcomeVideo(outcome, 'course', 'unit', sequences)).toEqual({ title: 'Reference lesson', href: '/sequences/language-sequence?course=course&unit=unit&v=79f34f55-04f9-422d-ac8b-cceeb6cba6df' });
  });
  it('does not expose missing, unrelated or malformed references', () => {
    expect(readOutcomeVideo(metadata, 'course', 'unit', sequences)).toBeNull();
    expect(readOutcomeVideo(outcome, 'course', 'unit', new Set())).toBeNull();
    expect(readOutcomeVideo({ ...outcome, official_learning_outcome: true }, 'course', 'unit', sequences)).toBeNull();
    expect(readOutcomeVideo({ ...outcome, assessment_video_reference: { ...reference, source_url: 'https://example.org' } }, 'course', 'unit', sequences)).toBeNull();
  });
});

describe('resolveUnitReviewPath', () => {
  const reference = { scope: 'existing_public_catalogue_association_and_title', sequence_slug: 'language-sequence', video_object_id: '79f34f55-04f9-422d-ac8b-cceeb6cba6df', video_id: '1HlZOUeP5aw', title: 'Reference lesson', source_url: 'https://www.youtube.com/watch?v=1HlZOUeP5aw' };
  const practice = { ...metadata, source_module_slug: 'language-study', assessment_video_reference: reference };
  const modules = [{ slug: 'language-study' }, { slug: 'other-study' }];
  const sequences = new Set(['language-sequence']);
  it('resolves a uniquely linked public review module with curricular context', () => {
    expect(resolveUnitReviewPath([{ metadata: practice }], modules, 'course', 'unit', sequences)).toBe('/modules/language-study?course=course&unit=unit#module-practice');
  });
  it('ignores unknown modules, sequences and ambiguous review destinations', () => {
    expect(resolveUnitReviewPath([{ metadata: practice }], [], 'course', 'unit', sequences)).toBeUndefined();
    expect(resolveUnitReviewPath([{ metadata: practice }], modules, 'course', 'unit', new Set())).toBeUndefined();
    expect(resolveUnitReviewPath([{ metadata: practice }, { metadata: { ...practice, source_module_slug: 'other-study' } }], modules, 'course', 'unit', sequences)).toBeUndefined();
  });
});
