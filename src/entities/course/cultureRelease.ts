import type { Json } from '@/integrations/supabase/types';
import { culturePublicationState, cultureSourceEvidence } from './culture';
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


type ReviewRow = {
  id: string; created_by: string | null; updated_at: string;
  published: boolean; status: string; source_id: string | null; source_url: string | null;
  metadata: Json;
  youtube_videos: readonly {
    youtube_video_id: string; canonical_url: string; status: string;
    updated_at: string; channel_title: string | null; metadata: Json;
  }[];
  external_sources: readonly { updated_at: string; metadata: Json }[];
};

function object(value: Json | undefined): Record<string, Json | undefined> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

/** Eligibility for starting a review, not approval. Server remains authoritative. */
export function cultureReviewSnapshot(row: ReviewRow, reviewerId: string | null): CultureReleaseSnapshot | null {
  const marker = object(object(row.metadata).culture);
  if (!reviewerId || row.created_by === reviewerId || marker.version !== 1
      || marker.batch !== 'culture-pilot-v1' || culturePublicationState(row, row.youtube_videos) !== 'draft') return null;
  const video = row.youtube_videos[0];
  const sources = row.external_sources.filter(source => {
    const meta = object(source.metadata);
    return meta.origin === 'tube-o2' && meta.culture_batch === 'culture-pilot-v1';
  });
  if (sources.length !== 1) return null;
  const source = sources[0];
  const meta = object(source.metadata);
  const evidence = cultureSourceEvidence(source.metadata);
  const observation = object(meta.provider_observation);
  const videoMeta = object(video.metadata);
  const verified = object(videoMeta.source_evidence);
  if (!evidence.observed || !evidence.rights || meta.youtube_id !== row.source_id
      || meta.culture_release_receipt_v1 !== undefined
      || videoMeta.metadata_verified_from_youtube_oembed !== true
      || verified.method !== 'youtube_oembed' || String(verified.status) !== '200'
      || !video.channel_title?.trim() || video.channel_title !== observation.observed_author
      || verified.author !== video.channel_title || verified.title !== observation.observed_title
      || !row.updated_at || !video.updated_at || !source.updated_at) return null;
  return { objectId: row.id, objectUpdatedAt: row.updated_at,
    videoUpdatedAt: video.updated_at, sourceUpdatedAt: source.updated_at };
}
