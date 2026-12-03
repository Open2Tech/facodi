import type { CultureReleaseDecision } from '@/shared/lib/validation';

export const CULTURE_REVIEW_CHECKS = [
  'identity_confirmed', 'publisher_rights_confirmed', 'audience_checked',
  'framing_checked', 'original_source_access_checked', 'independent_review_attested',
] as const satisfies readonly (keyof CultureReleaseDecision['review'])[];

export type CultureReleaseSnapshot = {
  objectId: string;
  objectUpdatedAt: string;
  videoUpdatedAt: string;
  sourceUpdatedAt: string;
};

export function cultureReleaseSnapshotKey(snapshot: CultureReleaseSnapshot) {
  return JSON.stringify([snapshot.objectId, snapshot.objectUpdatedAt,
    snapshot.videoUpdatedAt, snapshot.sourceUpdatedAt]);
}

/** Keep the exact database timestamps; JS Date conversion loses PostgreSQL microseconds. */
export function cultureReleasePayload(snapshot: CultureReleaseSnapshot, decision: CultureReleaseDecision) {
  return {
    p_object: snapshot.objectId,
    p_expected_object_updated_at: snapshot.objectUpdatedAt,
    p_expected_video_updated_at: snapshot.videoUpdatedAt,
    p_expected_source_updated_at: snapshot.sourceUpdatedAt,
    p_review: decision.review,
    p_note: decision.note,
  };
}
export type CultureReleasePayload = ReturnType<typeof cultureReleasePayload>;
