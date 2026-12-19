import { z } from 'zod';
import { supabase } from '@/shared/api/supabase/supabaseClient';
import { getSupabaseErrorMessage } from '@/shared/api/supabase/supabaseErrors';
import { readAllPages } from '@/shared/api/supabase/pagination';
import type { Completion } from './milestones';
import { parseSequenceItems, parseSequenceUnits, SCHOOL_STARTER_GROUPS, youtubeThumbnail, type SchoolStarterRecommendation, type Sequence, type SequenceProgressSummary, type SequenceDirectoryEntry, type SequenceSummary, type VideoProgress, type VideoSequence } from './sequence';
import { readSequenceCompanionGuide } from './sequenceCompanion';

const PROGRESS_FIELDS = 'video_id, completed_at, last_position_seconds, updated_at';
const SEQUENCE_SUMMARY_BATCH_SIZE = 25;
const MAX_POSITION = 10_000_000;

const sequenceOverviewSchema = z.array(z.object({
  slug: z.string(), title: z.string(), total: z.number(), started: z.number(),
  completed: z.number(), updatedAt: z.string(),
}));

const schoolStarterMetadataSchema = z.object({
  recommendation_set: z.literal('facodi_school_starter_v1'),
  country: z.enum(['PT', 'BR']),
  group_key: z.enum(SCHOOL_STARTER_GROUPS),
  school_year: z.number().int().positive().nullable(),
  editorial_scope: z.literal('supplementary_study_not_curriculum_mapping'),
});

type ProgressRow = { video_id: string; completed_at: string | null; last_position_seconds: number; updated_at: string };
const toProgress = (row: ProgressRow): VideoProgress => ({
  videoId: row.video_id, completedAt: row.completed_at, lastPosition: row.last_position_seconds, updatedAt: row.updated_at,
});

export async function listSequences(unitCode: string | null, signal?: AbortSignal): Promise<SequenceSummary[]> {
  const { data, error } = await supabase.rpc('list_public_editorial_sequences_v1', unitCode ? { p_unit_code: unitCode } : {}).abortSignal(signal);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return mapSequenceSummaries(data ?? []);
}

export const SEQUENCE_DIRECTORY_PAGE_SIZE = 50;
/** Continuation pages are larger (RPC maximum) so the full directory needs few round trips. */
const SEQUENCE_DIRECTORY_CONTINUATION_SIZE = 200;
export async function listSequenceDirectoryPage(cursor?: Pick<SequenceDirectoryEntry, 'id' | 'title'>, signal?: AbortSignal, limit = SEQUENCE_DIRECTORY_PAGE_SIZE): Promise<SequenceDirectoryEntry[]> {
  const { data, error } = await supabase.rpc('list_public_editorial_sequence_directory_page_v1', {
    p_limit: limit,
    ...(cursor ? { p_after_id: cursor.id, p_after_title: cursor.title } : {}),
  }).abortSignal(signal);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  if (!Array.isArray(data) || data.length > limit) throw new Error('Invalid sequence directory page');
  return data.map(row => ({ id: row.playlist_id, slug: row.playlist_slug, title: row.playlist_title,
    description: row.playlist_description ?? '', language: row.language || null, unitCodes: row.unit_codes ?? [] }));
}

/** Sequential continuation; never repeat the first page or silently return a partial directory. */
export async function completeSequenceDirectory(first: SequenceDirectoryEntry[], signal?: AbortSignal): Promise<SequenceDirectoryEntry[]> {
  const rows = [...first];
  const seen = new Set(rows.map(row => row.id));
  if (seen.size !== rows.length) throw new Error('Repeated sequence directory entry');
  let current = first;
  let requested = SEQUENCE_DIRECTORY_PAGE_SIZE;
  for (let i = 0; current.length === requested; i++) {
    if (i >= 200) throw new Error('Sequence directory read limit exceeded');
    requested = SEQUENCE_DIRECTORY_CONTINUATION_SIZE;
    current = await listSequenceDirectoryPage(current[current.length - 1], signal, requested);
    for (const row of current) {
      if (seen.has(row.id)) throw new Error('Repeated sequence directory cursor');
      seen.add(row.id);
      rows.push(row);
    }
  }
  return rows;
}

export async function listSequenceSummaries(ids: string[], signal?: AbortSignal): Promise<SequenceSummary[]> {
  if (!ids.length) return [];
  if (ids.length > SEQUENCE_SUMMARY_BATCH_SIZE) throw new Error(`Maximum ${SEQUENCE_SUMMARY_BATCH_SIZE} sequence IDs`);
  const { data, error } = await supabase.rpc('get_public_editorial_sequence_summaries_v1', { p_ids: ids }).abortSignal(signal);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  const rows = mapSequenceSummaries(data ?? []);
  const byId = new Map(rows.map(row => [row.id, row]));
  if (byId.size !== ids.length || rows.length !== ids.length || ids.some(id => !byId.has(id))) {
    throw new Error('Sequence directory changed; reload the catalogue');
  }
  return ids.map(id => byId.get(id)!);
}

/** Returns the public summaries that still exist for a learner's completed sequence IDs. */
export async function listPublishedSequenceSummaries(ids: readonly string[], signal?: AbortSignal): Promise<SequenceSummary[]> {
  const uniqueIds = [...new Set(ids)];
  const result: SequenceSummary[] = [];
  for (let from = 0; from < uniqueIds.length; from += SEQUENCE_SUMMARY_BATCH_SIZE) {
    const { data, error } = await supabase.rpc('get_public_editorial_sequence_summaries_v1', {
      p_ids: uniqueIds.slice(from, from + SEQUENCE_SUMMARY_BATCH_SIZE),
    }).abortSignal(signal);
    if (error) throw new Error(getSupabaseErrorMessage(error));
    result.push(...mapSequenceSummaries(data ?? []));
  }
  return result;
}

/** Culture only: never download the campus-wide sequence catalogue for this tab. */
export async function listCultureSequences(signal?: AbortSignal): Promise<SequenceSummary[]> {
  const paths = await readAllPages((from, to) => supabase.from('learning_objects').select('id')
    .eq('object_type', 'playlist').eq('published', true).eq('status', 'active')
    .like('slug', 'cultura-percurso-%').order('title').order('id').range(from, to).abortSignal(signal));
  const result: SequenceSummary[] = [];
  for (let from = 0; from < paths.length; from += SEQUENCE_SUMMARY_BATCH_SIZE) {
    // The existing public summary RPC enforces RLS, publication and native sequence eligibility.
    const { data, error } = await supabase.rpc('get_public_editorial_sequence_summaries_v1', {
      p_ids: paths.slice(from, from + SEQUENCE_SUMMARY_BATCH_SIZE).map(path => path.id),
    }).abortSignal(signal);
    if (error) throw new Error(getSupabaseErrorMessage(error));
    result.push(...mapSequenceSummaries(data ?? []));
  }
  return result;
}

export async function listSequenceSummariesBySlug(slugs: readonly string[], signal: AbortSignal): Promise<SequenceSummary[]> {
  if (!slugs.length) return [];
  const { data: playlists, error: lookupError } = await supabase.from('learning_objects').select('id')
    .in('slug', slugs).eq('object_type', 'playlist').eq('published', true).eq('status', 'active').abortSignal(signal);
  if (lookupError) throw new Error(getSupabaseErrorMessage(lookupError));
  if (!playlists?.length) return [];
  const { data, error } = await supabase.rpc('get_public_editorial_sequence_summaries_v1', {
    p_ids: playlists.map(playlist => playlist.id),
  }).abortSignal(signal);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return mapSequenceSummaries(data ?? []);
}

export async function listSchoolStarterRecommendations(signal?: AbortSignal): Promise<SchoolStarterRecommendation[]> {
  const { data: relations, error } = await supabase.from('learning_object_relations')
    .select('child_object_id, position, metadata')
    .eq('relation_type', 'recommended_for')
    .eq('created_by_mechanism', 'facodi_school_starter_curation_v1')
    .contains('metadata', { recommendation_set: 'facodi_school_starter_v1' })
    .order('position')
    .abortSignal(signal);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  if (!relations?.length) return [];

  const parsed = relations.map(relation => ({
    childId: relation.child_object_id,
    position: z.number().int().positive().parse(relation.position),
    metadata: schoolStarterMetadataSchema.parse(relation.metadata),
  }));
  const summaries = await listPublishedSequenceSummaries(
    [...new Set(parsed.map(row => row.childId))],
    signal,
  );
  const byId = new Map(summaries.map(summary => [summary.id, summary]));

  return parsed.flatMap(row => {
    const sequence = byId.get(row.childId);
    return sequence ? [{
      ...sequence,
      country: row.metadata.country,
      groupKey: row.metadata.group_key,
      schoolYear: row.metadata.school_year,
      position: row.position,
    }] : [];
  });
}

export async function listSequencesForUnit(unitId: string, signal?: AbortSignal): Promise<SequenceSummary[]> {
  const { data, error } = await supabase.rpc('list_public_editorial_sequences_v2', { p_unit_id: unitId }).abortSignal(signal);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return mapSequenceSummaries(data ?? []);
}

function mapSequenceSummaries(data: import('@/integrations/supabase/types').Database['facodi']['Functions']['list_public_editorial_sequences_v1']['Returns']): SequenceSummary[] {
  return data.map(row => ({
    id: row.playlist_id, slug: row.playlist_slug, title: row.playlist_title, description: row.playlist_description ?? '',
    language: row.language || null, itemCount: row.item_count, unitCodes: row.unit_codes ?? [], cover: youtubeThumbnail(row.cover_youtube_id),
  }));
}

/** Public sequence with its reviewed lessons; null when it is unpublished, unknown or not editorial. */
export async function getSequence(slug: string, signal?: AbortSignal): Promise<Sequence | null> {
  const { data, error } = await supabase.rpc('get_public_editorial_playlist_v3', { p_slug: slug }).abortSignal(signal);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  const row = data?.[0];
  if (!row) return null;
  if (!Array.isArray(row.items) || row.items.some(item =>
    item !== null && typeof item === 'object' && !Array.isArray(item)
    && typeof item.video_id === 'string' && typeof item.title === 'string'
    && (!('slug' in item) || !('activity' in item)))) {
    throw new Error('Invalid sequence lesson metadata');
  }
  return {
    id: row.playlist_id, slug: row.playlist_slug, title: row.playlist_title, description: row.playlist_description ?? '',
    language: row.language || null, verifiedCount: row.verified_metadata_count,
    items: parseSequenceItems(row.items),
    units: parseSequenceUnits(row.curricular_units),
    companionGuide: readSequenceCompanionGuide(row.companion_guide),
  };
}

export async function listMyProgress(userId: string, playlistId: string, signal?: AbortSignal) {
  const { data, error } = await supabase.from('editorial_playlist_progress').select(PROGRESS_FIELDS)
    .eq('user_id', userId).eq('playlist_id', playlistId).abortSignal(signal);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return data.map(toProgress);
}

/** Sequences the learner can reach from a video page; same visibility rules as the sequence page. */
export async function listSequencesForVideo(videoId: string, signal?: AbortSignal): Promise<VideoSequence[]> {
  const { data, error } = await supabase.rpc('list_public_sequences_for_video_v1', { p_video_id: videoId }).abortSignal(signal);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return (data ?? []).map(row => ({ id: row.playlist_id, slug: row.playlist_slug, title: row.playlist_title, position: row.lesson_position, total: row.item_count }));
}

/** Ids of the learner's sequences in which this lesson is marked as done. */
export async function listMyCompletedSequencesForVideo(userId: string, videoId: string, signal?: AbortSignal) {
  const { data, error } = await supabase.from('editorial_playlist_progress').select('playlist_id')
    .eq('user_id', userId).eq('video_id', videoId).not('completed_at', 'is', null).abortSignal(signal);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return new Set(data.map(row => row.playlist_id));
}

/** Records that the learner opened a lesson, without touching progress that already exists. */
export async function markStarted(userId: string, playlistId: string, videoId: string) {
  const { error } = await supabase.from('editorial_playlist_progress')
    .upsert({ user_id: userId, playlist_id: playlistId, video_id: videoId }, { onConflict: 'user_id,playlist_id,video_id', ignoreDuplicates: true });
  if (error) throw new Error(getSupabaseErrorMessage(error));
}

/**
 * Self-reported progress. Learners may only update the position and completion columns, so this
 * updates first and inserts only when the row is new, instead of an upsert that would rewrite the key.
 */
export async function saveProgress(userId: string, playlistId: string, videoId: string, patch: { completed?: boolean; position?: number }): Promise<VideoProgress> {
  const values: { completed_at?: string | null; last_position_seconds?: number } = {};
  if (patch.completed !== undefined) values.completed_at = patch.completed ? new Date().toISOString() : null;
  if (patch.position !== undefined) values.last_position_seconds = Math.min(MAX_POSITION, Math.max(0, Math.floor(patch.position)));
  const update = () => supabase.from('editorial_playlist_progress').update(values)
    .eq('user_id', userId).eq('playlist_id', playlistId).eq('video_id', videoId).select(PROGRESS_FIELDS);
  const updated = await update();
  if (updated.error) throw new Error(getSupabaseErrorMessage(updated.error));
  if (updated.data[0]) return toProgress(updated.data[0]);
  const inserted = await supabase.from('editorial_playlist_progress')
    .insert({ user_id: userId, playlist_id: playlistId, video_id: videoId, ...values }).select(PROGRESS_FIELDS);
  if (inserted.error?.code === '23505') {
    // Another tab created the row between both requests.
    const retried = await update();
    if (retried.error) throw new Error(getSupabaseErrorMessage(retried.error));
    if (retried.data[0]) return toProgress(retried.data[0]);
  }
  if (inserted.error) throw new Error(getSupabaseErrorMessage(inserted.error));
  if (!inserted.data[0]) throw new Error('progress_not_saved');
  return toProgress(inserted.data[0]);
}

export async function resetProgress(userId: string, playlistId: string) {
  const { error } = await supabase.from('editorial_playlist_progress').delete().eq('user_id', userId).eq('playlist_id', playlistId);
  if (error) throw new Error(getSupabaseErrorMessage(error));
}

/** Sequences the learner has started, most recent activity first, with server-computed totals. */
export async function listMySequences(userId: string, limit: number, signal?: AbortSignal): Promise<{ items: SequenceProgressSummary[]; total: number }> {
  const { data, error } = await supabase.rpc('list_my_editorial_sequences_v1', { p_user_id: userId, p_limit: limit }).abortSignal(signal);
  if (!error) {
    const row = data?.[0];
    return { total: Number(row?.total ?? 0), items: sequenceOverviewSchema.parse(row?.items ?? []) };
  }
  // A rolling deployment may still serve the previous database revision.
  if (error.code !== 'PGRST202') throw new Error(getSupabaseErrorMessage(error));
  return listMySequencesLegacy(userId, limit, signal);
}

async function listMySequencesLegacy(userId: string, limit: number, signal?: AbortSignal): Promise<{ items: SequenceProgressSummary[]; total: number }> {
  const data = await readAllPages((from, to) => supabase.from('editorial_playlist_progress').select('playlist_id, updated_at')
    .eq('user_id', userId).order('updated_at', { ascending: false }).order('playlist_id').order('video_id')
    .range(from, to).abortSignal(signal));
  const latest = new Map<string, string>();
  for (const row of data) if (!latest.has(row.playlist_id)) latest.set(row.playlist_id, row.updated_at);
  const recent = [...latest.keys()].slice(0, limit);
  if (!recent.length) return { items: [], total: 0 };
  const { data: playlists, error: playlistError } = await supabase.from('learning_objects').select('id, slug')
    .in('id', recent).abortSignal(signal);
  if (playlistError) throw new Error(getSupabaseErrorMessage(playlistError));
  const slugs = new Map(playlists.map(playlist => [playlist.id, playlist.slug]));
  const items = await Promise.all(recent.flatMap(id => {
    const slug = slugs.get(id);
    if (!slug) return [];
    return [supabase.rpc('get_my_editorial_playlist_progress_v1', { p_slug: slug }).abortSignal(signal).then(({ data: rows, error: rpcError }) => {
      if (rpcError) throw new Error(getSupabaseErrorMessage(rpcError));
      const row = rows?.[0];
      return row ? [{ slug, title: row.playlist_title, total: Number(row.total_items), started: Number(row.started_items), completed: Number(row.completed_items), updatedAt: latest.get(id)! }] : [];
    })];
  }));
  return { items: items.flat(), total: latest.size };
}

/** Every lesson the learner marked as done, in any sequence: their own rows only (filter and RLS). */
export async function listMyCompletions(userId: string, signal?: AbortSignal): Promise<Completion[]> {
  const data = await readAllPages((from, to) => supabase.from('editorial_playlist_progress').select('playlist_id, video_id, completed_at')
    .eq('user_id', userId).not('completed_at', 'is', null).order('completed_at').order('playlist_id').order('video_id')
    .range(from, to).abortSignal(signal));
  return data.flatMap(row => (row.completed_at ? [{ playlistId: row.playlist_id, videoId: row.video_id, completedAt: row.completed_at }] : []));
}

/** Raw editorial order snapshot; callers validate its shape before use. */
export async function getEditorialSequenceOrder(slug: string, signal?: AbortSignal) {
  const { data, error } = await supabase.rpc('get_editorial_sequence_order_v1', { p_slug: slug }).abortSignal(signal);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return data;
}

export async function reorderEditorialSequence(
  playlistId: string, expectedRevision: number, expectedOrder: string[], newOrder: string[],
) {
  const { data, error } = await supabase.rpc('reorder_editorial_sequence_v1', {
    p_playlist_id: playlistId,
    p_expected_revision: expectedRevision,
    p_expected_order: expectedOrder,
    p_new_order: newOrder,
  });
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return data;
}
