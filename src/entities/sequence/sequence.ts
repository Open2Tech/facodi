import type { Json } from '@/integrations/supabase/types';
import { matchesStudyArea } from '@/shared/catalog/studyAreas';
import { plainText } from '@/shared/lib/text';
import type { SequenceCompanionGuide } from './sequenceCompanion';

/** A FACODI-owned editorial sequence: an ordered, reviewed list of external YouTube lessons. */
export interface SequenceDirectoryEntry {
  id: string;
  slug: string;
  title: string;
  description: string;
  language: string | null;
  unitCodes: string[];
}

export interface SequenceSummary extends SequenceDirectoryEntry {
  itemCount: number;
  /** Thumbnail of the first lesson, used as the sequence cover. */
  cover: string | null;
}

export const SCHOOL_STARTER_GROUPS = ['math', 'science', 'humanities', 'languages'] as const;
export type SchoolStarterGroup = typeof SCHOOL_STARTER_GROUPS[number];

export interface SchoolStarterRecommendation extends SequenceSummary {
  country: 'PT' | 'BR';
  groupKey: SchoolStarterGroup;
  schoolYear: number | null;
  position: number;
}

export interface SequenceItem {
  position: number;
  videoId: string;
  /** Catalogue slug of the video resource, when the learner can open its page. */
  slug: string | null;
  youtubeId: string | null;
  title: string;
  channel: string | null;
  language: string | null;
  youtubeUrl: string | null;
  thumbnail: string | null;
  metadataVerified: boolean;
  /** Optional for older RPC deployments and lessons without recorded duration. */
  durationSeconds?: number | null;
  /** Optional FACODI editorial exercise associated with this lesson. */
  activity?: string | null;
  showStudyReflection?: boolean;
}

export interface SequenceUnit {
  unitCode: string;
  unitSlug: string;
  unitTitle: string;
  courseCode: string;
  courseSlug: string;
}

export interface Sequence {
  id: string;
  slug: string;
  title: string;
  description: string;
  language: string | null;
  verifiedCount: number;
  items: SequenceItem[];
  units: SequenceUnit[];
  companionGuide: SequenceCompanionGuide | 'invalid' | null;
}

export interface VideoProgress {
  videoId: string;
  completedAt: string | null;
  lastPosition: number;
  updatedAt: string;
}

export interface SequenceProgressSummary {
  slug: string;
  title: string;
  total: number;
  started: number;
  completed: number;
  updatedAt: string;
}

/** Recent activity only: absence from the bounded overview is not evidence of zero progress. */
export function findUnitResume(items: readonly SequenceProgressSummary[], slugs: readonly string[]) {
  const available = new Set(slugs);
  return items.find(item => available.has(item.slug) && item.total > 0
    && item.started > 0 && item.completed >= 0 && item.completed < item.total) ?? null;
}

const record = (value: Json | undefined): Record<string, Json | undefined> =>
  value && typeof value === 'object' && !Array.isArray(value) ? value : {};
const text = (value: Json | undefined) => (typeof value === 'string' && value.trim() ? value.trim() : null);

/** Same size the rest of the catalogue uses; the stored maxres URL is heavy and missing for some videos. */
export function youtubeThumbnail(youtubeId: string | null) {
  return youtubeId && /^[\w-]{11}$/.test(youtubeId) ? `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg` : null;
}

function foldText(value: string) {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
}

/** Search visible sequence content and unit codes; base-language filters include regional variants. */
export function filterSequences<T extends SequenceDirectoryEntry>(sequences: T[], search: string, language: string, area = '') {
  const term = foldText(search.trim());
  return sequences.filter(sequence => {
    const baseLanguage = sequence.language?.split('-')[0].toLowerCase();
    if (language && baseLanguage !== language.toLowerCase()) return false;
    if (area && !matchesStudyArea(sequence.title + ' ' + plainText(sequence.description), area)) return false;
    if (!term) return true;
    return [sequence.title, plainText(sequence.description), ...sequence.unitCodes]
      .some(value => foldText(value).includes(term));
  });
}

export function parseSequenceItems(value: Json): SequenceItem[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap(entry => {
    const item = record(entry);
    const videoId = text(item.video_id);
    const title = text(item.title);
    if (!videoId || !title) return [];
    const youtubeId = text(item.youtube_id);
    return [{
      position: typeof item.position === 'number' ? item.position : 0,
      videoId,
      slug: text(item.slug),
      activity: text(item.activity),
      ...(item.show_study_reflection === true && { showStudyReflection: true }),
      youtubeId,
      title,
      channel: text(item.channel),
      language: text(item.language),
      youtubeUrl: text(item.youtube_url),
      thumbnail: youtubeThumbnail(youtubeId) ?? text(item.thumbnail_url),
      metadataVerified: item.metadata_verified === true,
      durationSeconds: validLessonDuration(item.duration_seconds),
    }];
  });
}

export function parseSequenceUnits(value: Json): SequenceUnit[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap(entry => {
    const unit = record(entry);
    const unitSlug = text(unit.unit_slug);
    const courseSlug = text(unit.course_slug);
    if (!unitSlug || !courseSlug) return [];
    return [{
      unitCode: text(unit.unit_code) ?? unitSlug,
      unitSlug,
      unitTitle: text(unit.unit_title) ?? unitSlug,
      courseCode: text(unit.course_code) ?? courseSlug,
      courseSlug,
    }];
  });
}

export type LessonFilter = 'all' | 'remaining' | 'completed';

/** Keep original positions and ordering; filtering never changes playback or next/previous navigation. */
export function filterSequenceLessons(items: SequenceItem[], progress: ReadonlyMap<string, VideoProgress>, search: string, filter: LessonFilter) {
  const tokens = foldText(search.trim()).split(/\s+/).filter(Boolean);
  return items.map((item, index) => ({ item, index })).filter(({ item }) => {
    const complete = Boolean(progress.get(item.videoId)?.completedAt);
    if (filter === 'remaining' && complete || filter === 'completed' && !complete) return false;
    const searchable = foldText([item.title, item.channel ?? ''].join(' '));
    return tokens.every(token => searchable.includes(token));
  });
}

/** Where to pick up: the first lesson not yet completed, or the first lesson once everything is done. */
export function nextItem(items: SequenceItem[], progress: ReadonlyMap<string, VideoProgress>) {
  return items.find(item => !progress.get(item.videoId)?.completedAt) ?? items[0] ?? null;
}

export function completedCount(items: SequenceItem[], progress: ReadonlyMap<string, VideoProgress>) {
  return items.filter(item => progress.get(item.videoId)?.completedAt).length;
}

/** Whole-number percentage that only reads 100 when every lesson is done. */
export function completionPercent(completed: number, total: number) {
  if (total <= 0) return 0;
  return completed >= total ? 100 : Math.min(99, Math.floor((completed / total) * 100));
}

/** A public sequence that contains a given lesson, with that lesson's place in it. */
export interface VideoSequence {
  id: string;
  slug: string;
  title: string;
  position: number;
  total: number;
}

/** Null is unknown; zero or a malformed duration is never treated as a finished video. */
export function validLessonDuration(value: unknown): number | null {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 && value <= 10_000_000 ? value : null;
}

export function sequenceStudyDuration(items: SequenceItem[], progress: ReadonlyMap<string, VideoProgress>) {
  let totalSeconds = 0, remainingSeconds = 0, knownLessons = 0, unknownRemaining = 0, remainingLessons = 0;
  for (const item of items) {
    const duration = validLessonDuration(item.durationSeconds);
    const row = progress.get(item.videoId);
    if (duration !== null) { totalSeconds += duration; knownLessons++; }
    if (row?.completedAt) continue;
    remainingLessons++;
    if (duration === null) { unknownRemaining++; continue; }
    const position = typeof row?.lastPosition === 'number' && Number.isFinite(row.lastPosition)
      ? Math.min(duration, Math.max(0, Math.floor(row.lastPosition))) : 0;
    remainingSeconds += duration - position;
  }
  return { totalSeconds, remainingSeconds, knownLessons, unknownRemaining, remainingLessons };
}
