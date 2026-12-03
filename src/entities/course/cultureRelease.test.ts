import { describe, expect, it } from 'vitest';
import { cultureReleaseDecisionSchema } from '@/shared/lib/validation';
import { CULTURE_REVIEW_CHECKS, cultureReleasePayload, cultureReleaseSnapshotKey } from './cultureRelease';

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
