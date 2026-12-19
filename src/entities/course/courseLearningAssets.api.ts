import { supabase } from '@/shared/api/supabase/supabaseClient';
import { readAllPages } from '@/shared/api/supabase/pagination';
import { PUBLIC_LEARNING_OBJECT_STATUSES } from '@/entities/facodi/publication';
import {
  composeCourseLearningAssets, emptyCourseLearningAssets, pickCourseFeaturedVideos,
  type CourseAssetRelation, type CourseAssetObject,
} from '@/entities/course/courseLearningAssets';

export interface CourseUnitAssetParent {
  learningObjectId: string | null;
  title: string;
}

const PARENT_BATCH = 20;
const FEATURED_VIDEOS = 6;
// Keep the JSON-path projection as a string rather than a TS literal: the generated
// Supabase SelectQueryError parser otherwise hits its recursive type-instantiation limit.
const COURSE_ASSET_COLUMNS: string = 'id, slug, title, description, source_url, object_type, source_type, playlist_type:metadata->>playlist_type, youtube_video_id:metadata->>youtube_video_id, duration_seconds:metadata->duration_seconds, channel_name:metadata->>channel_name, publisher_channel:metadata->>publisher_channel, source_creator:metadata->>source_creator, publisher:metadata->>publisher';

/** Resolve the course and its units in curriculum order, rather than requiring
 * editors to duplicate every reference as a direct course-level relation.
 * Every relation and object is still filtered by the caller's Supabase RLS. */
type CourseAssetRow = CourseAssetRelation & { child: CourseAssetObject | null };

export async function getCourseLearningAssets(
  courseObjectId: string | null,
  units: readonly CourseUnitAssetParent[],
  signal?: AbortSignal,
) {
  const labels = new Map<string, string>();
  if (courseObjectId) labels.set(courseObjectId, '');
  for (const unit of units) if (unit.learningObjectId) labels.set(unit.learningObjectId, unit.title);
  const parentIds = [...labels.keys()];
  if (!parentIds.length) return { ...emptyCourseLearningAssets(), featured: [] };

  const queries = [];
  for (let start = 0; start < parentIds.length; start += PARENT_BATCH) {
    const batch = parentIds.slice(start, start + PARENT_BATCH);
    queries.push(readAllPages((from, to) => supabase.from('learning_object_relations')
      .select(`parent_object_id, child_object_id, position, review_status:metadata->>review_status, child:learning_objects!learning_object_relations_child_object_id_fkey!inner(${COURSE_ASSET_COLUMNS})`)
      .in('parent_object_id', batch)
      .eq('relation_type', 'contains')
      .in('child.object_type', ['video', 'playlist', 'external_resource', 'document'])
      .eq('child.published', true)
      .in('child.status', PUBLIC_LEARNING_OBJECT_STATUSES)
      .order('position', { nullsFirst: false })
      .order('parent_object_id').order('child_object_id')
      .range(from, to)
      .abortSignal(signal)
      .overrideTypes<CourseAssetRow[], { merge: false }>()));
  }
  const replies = await Promise.all(queries);
  const rows = replies.flat();
  const objects = rows.flatMap(row => row.child ? [row.child] : []);
  const unitIds = parentIds.filter(id => id !== courseObjectId);
  return {
    ...composeCourseLearningAssets(parentIds, labels, rows, objects),
    featured: pickCourseFeaturedVideos(unitIds, rows, objects, FEATURED_VIDEOS),
  };
}
