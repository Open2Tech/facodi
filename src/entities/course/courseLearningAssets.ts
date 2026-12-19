import type { Json } from '@/integrations/supabase/types';

/** Public learning materials linked to a course or any of its curricular units.
 * Relations are resolved by the API under RLS; this helper only deduplicates visible objects.
 */
export interface CourseLearningAsset {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  sourceUrl: string | null;
  /** Video metadata is used only to render an existing, validated YouTube thumbnail. */
  metadata?: Json | null;
  /** Preserve the underlying learning-object type so modules use their native route. */
  objectType?: CourseLearningAssetType;
  /** Unit names where the same object appears, without duplicate cards. */
  unitTitles: string[];
  /** Exact curricular-unit learning object IDs for scoped filtering. */
  unitIds: string[];
}

export type CourseLearningAssetType = 'playlist' | 'external_resource' | 'document' | 'video' | 'module';

export interface CourseLearningAssets {
  videos: CourseLearningAsset[];
  playlists: CourseLearningAsset[];
  references: CourseLearningAsset[];
  guides: CourseLearningAsset[];
}

export interface CourseAssetRelation {
  parent_object_id: string;
  child_object_id: string;
  position: number | null;
  review_status?: string | null;
}

export interface CourseAssetObject {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  source_url: string | null;
  metadata?: Json | null;
  /** Sparse JSON fields selected by PostgREST rather than the entire metadata blob. */
  youtube_video_id?: string | null;
  duration_seconds?: number | null;
  /** Channel keys read by videoInfo(); legacy imports use the last three. */
  channel_name?: string | null;
  publisher_channel?: string | null;
  source_creator?: string | null;
  publisher?: string | null;
  object_type: string;
  /** Separate external playlists, topic-based study guides, and playable FACODI sequences. */
  source_type?: string | null;
  playlist_type?: string | null;
}

export const emptyCourseLearningAssets = (): CourseLearningAssets => ({
  videos: [], playlists: [], references: [], guides: [],
});

/** Caller supplies parent IDs in curriculum order and visible, published objects only. */
export function composeCourseLearningAssets(
  parentIds: readonly string[],
  unitLabels: ReadonlyMap<string, string>,
  relations: readonly CourseAssetRelation[],
  objects: readonly CourseAssetObject[],
): CourseLearningAssets {
  const result = emptyCourseLearningAssets();
  const byId = new Map(objects.map(object => [object.id, object]));
  const buckets = new Map<string, CourseLearningAsset>();
  const rank = new Map(parentIds.map((id, index) => [id, index]));
  const ordered = [...relations].sort((a, b) =>
    (rank.get(a.parent_object_id) ?? Number.MAX_SAFE_INTEGER) - (rank.get(b.parent_object_id) ?? Number.MAX_SAFE_INTEGER)
    || (a.position ?? Number.MAX_SAFE_INTEGER) - (b.position ?? Number.MAX_SAFE_INTEGER)
    || a.child_object_id.localeCompare(b.child_object_id));

  for (const relation of ordered) {
    const item = byId.get(relation.child_object_id);
    if (!item || !rank.has(relation.parent_object_id)) continue;
    let group: CourseLearningAsset[] | undefined;
    if (item.object_type === 'video') group = result.videos;
    else if (item.object_type === 'playlist') {
      // Playable editorial sequences have their own /sequences list and progress tracking.
      // Unplayable, generated topic outlines are study guides, not YouTube playlists.
      if (item.playlist_type === 'facodi_owned_editorial_sequence') continue;
      group = item.source_type === 'generated' ? result.guides : result.playlists;
    }
    else if (item.object_type === 'external_resource') group = result.references;
    else if (item.object_type === 'document' || item.object_type === 'module') group = result.guides;
    if (!group) continue;

    let asset = buckets.get(item.id);
    if (!asset) {
      asset = {
        id: item.id, slug: item.slug, title: item.title,
        description: item.description, sourceUrl: item.source_url,
        metadata: item.metadata ?? (item.object_type === 'video' ? sparseVideoMetadata(item) : undefined),
        objectType: item.object_type as CourseLearningAssetType,
        unitTitles: [], unitIds: [],
      };
      buckets.set(item.id, asset);
      group.push(asset);
    }
    const label = unitLabels.get(relation.parent_object_id);
    if (label && !asset.unitIds.includes(relation.parent_object_id)) asset.unitIds.push(relation.parent_object_id);
    if (label && !asset.unitTitles.includes(label)) asset.unitTitles.push(label);
  }
  return result;
}

const VIDEO_METADATA_KEYS = ['youtube_video_id', 'duration_seconds', 'channel_name', 'publisher_channel', 'source_creator', 'publisher'] as const;

function sparseVideoMetadata(item: CourseAssetObject): Json | undefined {
  const entries = VIDEO_METADATA_KEYS.flatMap(key => item[key] != null ? [[key, item[key]] as const] : []);
  return entries.length ? Object.fromEntries(entries) : undefined;
}

/**
 * Opening videos of the units' approved trails, in curated position order and without repeats.
 * Mirrors the public featured-video rule so the course page needs no second relations read.
 */
export function pickCourseFeaturedVideos(
  unitObjectIds: readonly string[],
  relations: readonly CourseAssetRelation[],
  objects: readonly CourseAssetObject[],
  limit: number,
): CourseLearningAsset[] {
  const units = new Set(unitObjectIds);
  const byId = new Map(objects.map(object => [object.id, object]));
  const picked = new Map<string, CourseLearningAsset>();
  const ordered = relations.filter(relation => units.has(relation.parent_object_id) && relation.review_status === 'approved'
    && byId.get(relation.child_object_id)?.object_type === 'video')
    .sort((a, b) => (a.position ?? Number.MAX_SAFE_INTEGER) - (b.position ?? Number.MAX_SAFE_INTEGER)
      || a.child_object_id.localeCompare(b.child_object_id));
  for (const relation of ordered) {
    if (picked.size === limit) break;
    if (picked.has(relation.child_object_id)) continue;
    const item = byId.get(relation.child_object_id)!;
    picked.set(item.id, {
      id: item.id, slug: item.slug, title: item.title, description: item.description, sourceUrl: item.source_url,
      metadata: item.metadata ?? sparseVideoMetadata(item), unitTitles: [], unitIds: [relation.parent_object_id],
    });
  }
  return [...picked.values()];
}

/** Accent-insensitive local filtering. Course-wide assets remain available in every UC. */
export function normalizeCourseMaterialTerm(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLocaleLowerCase();
}

export function filterCourseLearningAssets(
  assets: CourseLearningAssets,
  unitObjectId: string | null,
  search: string,
  unitCodesById?: ReadonlyMap<string, string>,
): CourseLearningAssets {
  const term = normalizeCourseMaterialTerm(search);
  const filter = (values: CourseLearningAsset[]) => values.filter(value => {
    const matchesUnit = !unitObjectId || !value.unitIds.length || value.unitIds.includes(unitObjectId);
    const matchesSearch = !term || normalizeCourseMaterialTerm([
      value.title, value.description ?? '', ...value.unitTitles,
      ...value.unitIds.map(id => unitCodesById?.get(id) ?? ''),
    ].join(' ')).includes(term);
    return matchesUnit && matchesSearch;
  });
  return {
    videos: filter(assets.videos),
    playlists: filter(assets.playlists),
    references: filter(assets.references),
    guides: filter(assets.guides),
  };
}

/** Rendering is incremental; filters still operate over all fetched public assets. */
export const COURSE_MATERIAL_PREVIEW = 6;
export const COURSE_MATERIAL_PAGE = 24;

export function nextCourseMaterialVisibleCount(total: number, current = COURSE_MATERIAL_PREVIEW): number {
  return Math.min(total, Math.max(COURSE_MATERIAL_PREVIEW, current) + COURSE_MATERIAL_PAGE);
}
