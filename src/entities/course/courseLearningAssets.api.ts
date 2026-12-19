import { supabase } from '@/shared/api/supabase/supabaseClient';
import { getSupabaseErrorMessage } from '@/shared/api/supabase/supabaseErrors';
import {
  composeCourseLearningAssets, emptyCourseLearningAssets, pickCourseFeaturedVideos,
  type CourseAssetRelation, type CourseAssetObject,
} from '@/entities/course/courseLearningAssets';

export interface CourseUnitAssetParent {
  learningObjectId: string | null;
  title: string;
}

const FEATURED_VIDEOS = 6;

/** Resolve the course and its units in curriculum order, rather than requiring
 * editors to duplicate every reference as a direct course-level relation.
 * One invoker RPC reads every parent in a single statement under the caller's RLS. */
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

  const { data, error } = await supabase.rpc('list_course_learning_assets_v1', { p_parent_ids: parentIds })
    .abortSignal(signal);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  const rows = (data ?? []) as unknown as CourseAssetRow[];
  const objects = rows.flatMap(row => row.child ? [row.child] : []);
  const unitIds = parentIds.filter(id => id !== courseObjectId);
  return {
    ...composeCourseLearningAssets(parentIds, labels, rows, objects),
    featured: pickCourseFeaturedVideos(unitIds, rows, objects, FEATURED_VIDEOS),
  };
}
