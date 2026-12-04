import { readReadingPriority } from '@/entities/course/readingPriority';
import { supabase } from '@/shared/api/supabase/supabaseClient';
import { getSupabaseErrorMessage } from '@/shared/api/supabase/supabaseErrors';

const PUBLIC_MODULE_FIELDS = 'id,slug,title,description,source_url,language,tags,metadata,objectives';
const PUBLIC_CHILD_FIELDS = 'id,slug,title,description,object_type,source_url,language';
// Match the public resource catalogue: a published object may be active or published.
const PUBLIC_RESOURCE_STATUSES = ['active', 'published'];

export function moduleResourcePath(type: string, slug: string): string {
  const encoded = encodeURIComponent(slug);
  return type === 'module' ? `/modules/${encoded}` : `/resources/${encoded}`;
}

export async function getModule(slug: string, signal?: AbortSignal) {
  const { data: module, error } = await supabase.from('learning_objects')
    .select(PUBLIC_MODULE_FIELDS)
    .eq('object_type', 'module').eq('slug', slug)
    .eq('published', true).in('status', PUBLIC_RESOURCE_STATUSES)
    .abortSignal(signal).maybeSingle();
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return module;
}

export async function getModuleContents(moduleId: string, signal?: AbortSignal) {
  const [{ data: contained, error: contentsError }, { data: parents, error: parentsError }] = await Promise.all([
    supabase.from('learning_object_relations')
      .select('child_object_id,position,metadata')
      .eq('parent_object_id', moduleId).eq('relation_type','contains')
      .order('position', { nullsFirst: false }).limit(100).abortSignal(signal),
    supabase.from('learning_object_relations')
      .select('parent_object_id')
      .eq('child_object_id', moduleId).eq('relation_type','contains')
      .limit(100).abortSignal(signal),
  ]);
  if (contentsError) throw new Error(getSupabaseErrorMessage(contentsError));
  if (parentsError) throw new Error(getSupabaseErrorMessage(parentsError));

  const childIds = [...new Set((contained ?? []).map(relation => relation.child_object_id))];
  const parentIds = [...new Set((parents ?? []).map(relation => relation.parent_object_id))];

  const [childReply, unitReply] = await Promise.all([
    childIds.length
      ? supabase.from('learning_objects').select(PUBLIC_CHILD_FIELDS)
          .in('id', childIds).eq('published', true).in('status', PUBLIC_RESOURCE_STATUSES)
          .abortSignal(signal)
      : Promise.resolve({ data: [], error: null }),
    parentIds.length
      ? supabase.from('curricular_units')
          .select('id,slug,title,metadata,courses!inner(slug,published,status)')
          .in('learning_object_id', parentIds)
          .eq('status','active').eq('courses.published',true).eq('courses.status','active')
          .abortSignal(signal)
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (childReply.error) throw new Error(getSupabaseErrorMessage(childReply.error));
  if (unitReply.error) throw new Error(getSupabaseErrorMessage(unitReply.error));

  const byId = new Map((childReply.data ?? []).map(item => [item.id, item]));
  const items = (contained ?? []).flatMap(relation => {
    const item = byId.get(relation.child_object_id);
    return item ? [{ ...item, editorialPriority: readReadingPriority(relation.metadata) }] : [];
  });
  return { items, units: unitReply.data ?? [] };
}

export type StudyModuleDetail = { module: NonNullable<Awaited<ReturnType<typeof getModule>>> } & Awaited<ReturnType<typeof getModuleContents>>;
