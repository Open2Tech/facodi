import type { Json } from '@/integrations/supabase/types';
import { culturePublicationState } from './culture';
import type { CultureReleaseSnapshot } from './cultureRelease';

type WithdrawalRow = {
  id: string; updated_at: string; status: string; published: boolean;
  source_id: string | null; source_url: string | null; metadata: Json;
  youtube_videos: readonly { id: string; youtube_video_id: string; canonical_url: string; status: string; updated_at: string }[];
  external_sources: readonly { updated_at: string; metadata: Json }[];
};
const record = (value: Json | undefined): Record<string, Json | undefined> =>
  value && typeof value === 'object' && !Array.isArray(value) ? value : {};

/** Eligibility only; the transaction must still check authorization and exact row versions. */
export function cultureWithdrawalSnapshot(row: WithdrawalRow, editorId: string | null): CultureReleaseSnapshot | null {
  const meta = record(row.metadata), marker = record(meta.culture);
  if (!editorId || marker.version !== 1 || marker.batch !== 'culture-pilot-v1'
      || meta.culture_release_contract !== 'reviewed_video_v1' || meta.publication_scope !== 'original_youtube_reference'
      || culturePublicationState(row, row.youtube_videos) !== 'published') return null;
  const video = row.youtube_videos[0];
  const sources = row.external_sources.filter(source => {
    const m = record(source.metadata);
    return m.origin === 'tube-o2' && m.culture_batch === 'culture-pilot-v1';
  });
  if (sources.length !== 1) return null;
  const source = sources[0], m = record(source.metadata), receipt = record(m.culture_release_receipt_v1);
  if (m.culture_withdrawal_receipt_v1 !== undefined || m.youtube_id !== row.source_id
      || receipt.decision !== 'publish_original_reference' || receipt.object_id !== row.id
      || receipt.video_id !== video.id || receipt.youtube_id !== row.source_id
      || typeof receipt.id !== 'string' || !receipt.id.trim()
      || !row.updated_at || !video.updated_at || !source.updated_at) return null;
  return { objectId: row.id, objectUpdatedAt: row.updated_at, videoUpdatedAt: video.updated_at, sourceUpdatedAt: source.updated_at };
}

export function cultureWithdrawalPayload(snapshot: CultureReleaseSnapshot, reason: string, confirm: boolean) {
  const note = reason.trim();
  if (!confirm || note.length < 20 || note.length > 2000) return null;
  return { p_object: snapshot.objectId, p_expected_object_updated_at: snapshot.objectUpdatedAt,
    p_expected_video_updated_at: snapshot.videoUpdatedAt, p_expected_source_updated_at: snapshot.sourceUpdatedAt,
    p_reason: note, p_confirm: true as const };
}
export type CultureWithdrawalPayload = NonNullable<ReturnType<typeof cultureWithdrawalPayload>>;
