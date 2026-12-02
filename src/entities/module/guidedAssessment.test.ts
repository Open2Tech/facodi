import { describe, expect, it } from 'vitest';
import { readGuidedAssessment, studyDescription, resolveAssessmentReferences } from '@/entities/module/guidedAssessment';

const data = { attempt_guidance: 'Try the original activity.', review_guidance: 'Compare the answers.', reference_slugs: ['task', 'key', 'task', 'missing', 'video'], score_sync: false, certification: false, scoring: 'external_or_self_review_only' };
const assessment = { attempt: data.attempt_guidance, review: data.review_guidance, referenceSlugs: ['task', 'key', 'missing', 'video'] };

describe('guided assessment', () => {
  it('accepts explicit optional guidance and deduplicates references', () => {
    expect(readGuidedAssessment({ self_assessment: data })).toEqual(assessment);
  });
  it('rejects missing, malformed or scored assessments', () => {
    for (const metadata of [null, {}, { self_assessment: [] }, ...[
      { score_sync: true }, { certification: true }, { scoring: 'automatic' }, { review_guidance: '' }, { reference_slugs: [1] },
    ].map(fields => ({ self_assessment: { ...data, ...fields } }))]) {
      expect(readGuidedAssessment(metadata)).toBeNull();
    }
  });
  it('removes only the exact duplicate description suffix', () => {
    const description = 'Study guidance.\n\nAutoavaliação orientada (FACODI): Try the original activity. Compare the answers.';
    expect(studyDescription(description, assessment)).toBe('Study guidance.');
    expect(studyDescription(description, null)).toBe(description);
    expect(studyDescription(description + ' Additional content.', assessment)).toBe(description + ' Additional content.');
  });
  it('resolves linked public external references in editorial order only', () => {
    const items = [{ slug: 'key', object_type: 'external_resource' }, { slug: 'video', object_type: 'video' }, { slug: 'task', object_type: 'external_resource' }];
    expect(resolveAssessmentReferences(assessment, items)).toEqual([items[2], items[0]]);
  });
});
