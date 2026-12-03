import { describe, expect, it } from 'vitest';
import { cultureReleaseDecisionSchema } from '@/shared/lib/validation';
import { CULTURE_REVIEW_CHECKS, cultureReleasePayload, cultureReleaseSnapshotKey, cultureReviewSnapshot } from './cultureRelease';

describe('reviewed cultural release payload', () => {
  const review = Object.fromEntries(CULTURE_REVIEW_CHECKS.map(key => [key, true]));
  const snapshot = {
    objectId: '10000000-0000-4000-8000-000000000001',
    objectUpdatedAt: '2026-01-01T00:00:00.123456+00:00',
    videoUpdatedAt: '2026-01-01T00:00:00.234567+00:00',
    sourceUpdatedAt: '2026-01-01T00:00:00.345678+00:00',
  };

  it('requires each explicit attestation and a substantive note', () => {
    for (const key of CULTURE_REVIEW_CHECKS) {
      expect(cultureReleaseDecisionSchema.safeParse({ review: { ...review, [key]: false }, note: 'Synthetic review of the original source.' }).success).toBe(false);
    }
    expect(cultureReleaseDecisionSchema.safeParse({ review: {}, note: 'Synthetic review of the original source.' }).success).toBe(false);
    expect(cultureReleaseDecisionSchema.safeParse({ review, note: '   too short   ' }).success).toBe(false);
    expect(cultureReleaseDecisionSchema.safeParse({ review, note: 'x'.repeat(2001) }).success).toBe(false);
  });

  it('preserves microsecond timestamps, scopes payload and trims the note', () => {
    const decision = cultureReleaseDecisionSchema.parse({ review: { ...review, reviewer_id: 'untrusted' }, note: '  Synthetic review of the original source.  ' });
    expect(cultureReleasePayload(snapshot, decision)).toEqual({
      p_object: snapshot.objectId,
      p_expected_object_updated_at: snapshot.objectUpdatedAt,
      p_expected_video_updated_at: snapshot.videoUpdatedAt,
      p_expected_source_updated_at: snapshot.sourceUpdatedAt,
      p_review: review,
      p_note: 'Synthetic review of the original source.',
    });
    for (const key of Object.keys(snapshot) as (keyof typeof snapshot)[]) {
      expect(cultureReleaseSnapshotKey({ ...snapshot, [key]: 'changed' })).not.toBe(cultureReleaseSnapshotKey(snapshot));
    }
  });
});


describe('candidate review eligibility', () => {
  const updated_at = '2026-01-01T00:00:00.123456Z';
  const reviewer = '20000000-0000-4000-8000-000000000002';
  const row = {
    id: '10000000-0000-4000-8000-000000000001', created_by: null, updated_at,
    published: false, status: 'draft', source_id: 'TEST_ONLY01',
    source_url: 'https://www.youtube.com/watch?v=TEST_ONLY01',
    metadata: { culture: { version: 1, batch: 'culture-pilot-v1' } },
    youtube_videos: [{
      youtube_video_id: 'TEST_ONLY01', canonical_url: 'https://www.youtube.com/watch?v=TEST_ONLY01',
      status: 'pending', updated_at, channel_title: 'Synthetic producer',
      metadata: { metadata_verified_from_youtube_oembed: true,
        source_evidence: { method: 'youtube_oembed', status: 200, title: 'Synthetic work', author: 'Synthetic producer' } },
    }],
    external_sources: [{
      updated_at, metadata: { origin: 'tube-o2', culture_batch: 'culture-pilot-v1', youtube_id: 'TEST_ONLY01',
        provider_observation: { method: 'youtube_oembed', outcome: 'metadata_found', http_status: 200, observed_title: 'Synthetic work', observed_author: 'Synthetic producer' },
        rights_observation: { scope: 'publisher_project_license', license: 'TEST ONLY', attribution: 'Synthetic producer', source_url: 'https://example.invalid/licence' },
      },
    }],
  };
  it('returns the exact snapshot for an eligible draft, without approving it', () => {
    expect(cultureReviewSnapshot(row, reviewer)).toEqual({ objectId: row.id,
      objectUpdatedAt: updated_at, videoUpdatedAt: updated_at, sourceUpdatedAt: updated_at });
  });
  it('rejects no reviewer, creator, partial publication, ambiguous and mismatched sources, and absent rights evidence', () => {
    expect(cultureReviewSnapshot(row, null)).toBeNull();
    expect(cultureReviewSnapshot({ ...row, created_by: reviewer }, reviewer)).toBeNull();
    expect(cultureReviewSnapshot({ ...row, published: true, status: 'active' }, reviewer)).toBeNull();
    expect(cultureReviewSnapshot({ ...row, external_sources: [] }, reviewer)).toBeNull();
    expect(cultureReviewSnapshot({ ...row, external_sources: [...row.external_sources, ...row.external_sources] }, reviewer)).toBeNull();
    const source = row.external_sources[0];
    expect(cultureReviewSnapshot({ ...row, external_sources: [{ ...source, metadata: { ...source.metadata, youtube_id: 'OTHER' } }] }, reviewer)).toBeNull();
    expect(cultureReviewSnapshot({ ...row, external_sources: [{ ...source, metadata: { ...source.metadata, rights_observation: null } }] }, reviewer)).toBeNull();
    expect(cultureReviewSnapshot({ ...row, youtube_videos: [{ ...row.youtube_videos[0], channel_title: 'Different channel' }] }, reviewer)).toBeNull();
  });
});
