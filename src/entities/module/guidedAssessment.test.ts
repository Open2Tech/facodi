import { describe, expect, it } from 'vitest';
import { readGuidedAssessment, studyDescription, resolveAssessmentReferences, readAssessmentVideo, assessmentVideoPath } from '@/entities/module/guidedAssessment';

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

const video = { scope: 'existing_public_catalogue_association_and_title', sequence_slug: 'facodi-idiomas-seq-coreano-formalidades', video_object_id: '79f34f55-04f9-422d-ac8b-cceeb6cba6df', video_id: '1HlZOUeP5aw', title: 'Exercícios', source_url: 'https://www.youtube.com/watch?v=1HlZOUeP5aw' };
const reference = { sequenceSlug: video.sequence_slug, videoObjectId: video.video_object_id, title: video.title };
const metadata = (fields: object) => ({ self_assessment: { ...data, video_reference: { ...video, ...fields } } });

describe('guided assessment video', () => {
  it('accepts a canonical reference, without requiring full playback verification', () => {
    expect(readAssessmentVideo(metadata({ playback_rechecked: false }))).toEqual(reference);
    expect(readAssessmentVideo({ self_assessment: data })).toBeNull();
  });
  it('rejects malformed or unexpected destinations', () => {
    for (const fields of [{ sequence_slug: '../private' }, { video_object_id: video.video_id }, { source_url: 'https://example.com' }, { video_id: 'invalid' }, { scope: 'unknown' }, { title: '' }]) {
      expect(readAssessmentVideo(metadata(fields))).toBeNull();
    }
  });
  it('preserves a linked curricular context and selects the object UUID', () => {
    const units = [{ slug: 'coreano-comunicacao', courses: { slug: 'idiomas-coreano' } }];
    expect(assessmentVideoPath(reference, units, '')).toBe('/sequences/' + video.sequence_slug + '?course=idiomas-coreano&unit=coreano-comunicacao&v=' + video.video_object_id);
    expect(assessmentVideoPath(reference, [], '?course=other&unit=other')).toBe('/sequences/' + video.sequence_slug + '?v=' + video.video_object_id);
    const second = { slug: 'other', courses: { slug: 'other' } };
    expect(assessmentVideoPath(reference, [...units, second], '?course=idiomas-coreano&unit=coreano-comunicacao')).toContain('course=idiomas-coreano&unit=coreano-comunicacao');
    expect(assessmentVideoPath(reference, [...units, second], '?course=unlinked&unit=other')).toBe('/sequences/' + video.sequence_slug + '?v=' + video.video_object_id);
  });
});
