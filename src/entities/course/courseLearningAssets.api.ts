import { supabase } from '@/shared/api/supabase/supabaseClient';
import { toSupabaseReadError } from '@/shared/api/supabase/supabaseErrors';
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
 * One invoker RPC reads every parent in a single statement under the caller's RLS
 * and returns each object once with its links, however many units share it. */
type CourseAssetLink = Omit<CourseAssetRelation, 'child_object_id'>;
type CourseAssetRow = CourseAssetObject & { links: CourseAssetLink[] };

const byText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
/** The relation order of the SQL contract: position (nulls last), parent, child. */
const relationOrder = (a: CourseAssetRelation, b: CourseAssetRelation) =>
  (a.position ?? Number.MAX_SAFE_INTEGER) - (b.position ?? Number.MAX_SAFE_INTEGER)
  || byText(a.parent_object_id, b.parent_object_id) || byText(a.child_object_id, b.child_object_id);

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

  const { data, error, status } = await supabase.rpc('list_course_learning_assets_v2', { p_parent_ids: parentIds })
    .abortSignal(signal);
  if (error) throw toSupabaseReadError(error, status, signal);
  const objects = (data ?? []) as unknown as CourseAssetRow[];
  const relations = objects.flatMap(object => object.links.map(link => ({ ...link, child_object_id: object.id })))
    .sort(relationOrder);
  const unitIds = parentIds.filter(id => id !== courseObjectId);
  return {
    ...composeCourseLearningAssets(parentIds, labels, relations, objects),
    featured: pickCourseFeaturedVideos(unitIds, relations, objects, FEATURED_VIDEOS),
  };
}
