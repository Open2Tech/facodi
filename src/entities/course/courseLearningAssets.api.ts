import { supabase } from '@/shared/api/supabase/supabaseClient';
import { getSupabaseErrorMessage } from '@/shared/api/supabase/supabaseErrors';
import {
  composeCourseLearningAssets, emptyCourseLearningAssets,
  type CourseAssetRelation, type CourseAssetObject,
} from '@/entities/course/courseLearningAssets';

export interface CourseUnitAssetParent {
  learningObjectId: string | null;
  title: string;
}

const PARENT_BATCH = 20;
// Keep the JSON-path projection as a string rather than a TS literal: the generated
// Supabase SelectQueryError parser otherwise hits its recursive type-instantiation limit.
const COURSE_ASSET_COLUMNS: string = 'id, slug, title, description, source_url, object_type, source_type, playlist_type:metadata->>playlist_type, youtube_video_id:metadata->>youtube_video_id, duration_seconds:metadata->duration_seconds';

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
  if (!parentIds.length) return emptyCourseLearningAssets();

  // Keep the relation cap and parent batches. A left embed preserves the original
  // relation selection even if the child is hidden by RLS or publication filters.
  const queries = [];
  for (let start = 0; start < parentIds.length; start += PARENT_BATCH) {
    queries.push(supabase.from('learning_object_relations')
      .select(`parent_object_id, child_object_id, position, child:learning_objects!learning_object_relations_child_object_id_fkey(${COURSE_ASSET_COLUMNS})`)
      .in('parent_object_id', parentIds.slice(start, start + PARENT_BATCH))
      .eq('relation_type', 'contains')
      .in('child.object_type', ['video', 'playlist', 'external_resource', 'document'])
      .eq('child.published', true)
      .in('child.status', ['active', 'published'])
      .order('position', { nullsFirst: false })
      .limit(1000)
      .abortSignal(signal)
      .overrideTypes<CourseAssetRow[], { merge: false }>());
  }
  const replies = await Promise.all(queries);
  for (const reply of replies) if (reply.error) throw new Error(getSupabaseErrorMessage(reply.error));
  const rows = replies.flatMap(reply => reply.data ?? []);
  const objects = rows.flatMap(row => row.child ? [row.child] : []);
  return composeCourseLearningAssets(parentIds, labels, rows, objects);
}
