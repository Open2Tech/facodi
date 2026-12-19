import { readFormulas, type FormulaReference } from '@/entities/module/formulas';
import { readReadingPriority } from '@/entities/course/readingPriority';
import { PUBLIC_LEARNING_OBJECT_STATUSES } from '@/entities/facodi/publication';
import { supabase } from '@/shared/api/supabase/supabaseClient';
import { getSupabaseErrorMessage } from '@/shared/api/supabase/supabaseErrors';
import { readAllPages } from '@/shared/api/supabase/pagination';
import type { Json, Tables } from '@/integrations/supabase/types';

const PUBLIC_MODULE_FIELDS = 'id,slug,title,description,source_url,language,tags,metadata,objectives';
// The nested JSON projections exceed the generated Supabase select parser's depth.
const PUBLIC_CHILD_FIELDS: string = 'id,slug,title,description,object_type,source_url,language,source_first:metadata->source_first,resource_kind:metadata->resource_kind,publisher:metadata->publisher,author:metadata->author,publication_year:metadata->publication_year,publication_scope:metadata->publication_scope';
type PublicModuleChild = Pick<Tables<{ schema: 'facodi' }, 'learning_objects'>, 'id' | 'slug' | 'title' | 'description' | 'object_type' | 'source_url' | 'language'>
  & Record<'source_first' | 'resource_kind' | 'publisher' | 'author' | 'publication_year' | 'publication_scope', Json>;
type PublicModuleRelation = { child: PublicModuleChild | null; metadata: Tables<{ schema: 'facodi' }, 'learning_object_relations'>['metadata'] };
export function moduleResourcePath(type: string, slug: string): string {
  const encoded = encodeURIComponent(slug);
  return type === 'module' ? `/modules/${encoded}` : `/resources/${encoded}`;
}

export async function getModule(slug: string, signal?: AbortSignal) {
  const { data: module, error } = await supabase.from('learning_objects')
    .select(PUBLIC_MODULE_FIELDS)
    .eq('object_type', 'module').eq('slug', slug)
    .eq('published', true).in('status', PUBLIC_LEARNING_OBJECT_STATUSES)
    .abortSignal(signal).maybeSingle();
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return module;
}

export async function listPublicFormulaReferences(signal?: AbortSignal): Promise<FormulaReference[]> {
  const rows = await readAllPages((from, to) => supabase.from('learning_objects')
    .select('id,slug,title,metadata')
    .eq('object_type', 'module').eq('metadata->>resource_kind', 'formula_reference')
    .eq('published', true).in('status', PUBLIC_LEARNING_OBJECT_STATUSES)
    .order('title').order('id').range(from, to).abortSignal(signal));
  return rows.flatMap(row => {
    const formulas = readFormulas(row.metadata);
    return formulas.length ? [{ id: row.id, slug: row.slug, title: row.title, formulas }] : [];
  });
}

export async function getModuleItems(moduleId: string, signal?: AbortSignal) {
  const contained = await readAllPages((from, to) =>
    supabase.from('learning_object_relations')
      .select(`child_object_id,position,metadata,child:learning_objects!learning_object_relations_child_object_id_fkey!inner(${PUBLIC_CHILD_FIELDS})`)
      .eq('parent_object_id', moduleId).eq('relation_type','contains')
      .eq('child.published', true).in('child.status', PUBLIC_LEARNING_OBJECT_STATUSES)
      .order('position', { nullsFirst: false }).order('child_object_id')
      .range(from, to).abortSignal(signal)
      .overrideTypes<PublicModuleRelation[], { merge: false }>());
  const seen = new Set<string>();
  return contained.flatMap(relation => {
    if (!relation.child || seen.has(relation.child.id)) return [];
    seen.add(relation.child.id);
    return [{ ...relation.child, editorialPriority: readReadingPriority(relation.metadata) }];
  });
}

export async function getModuleUnits(moduleId: string, signal?: AbortSignal) {
  const parents = await readAllPages((from, to) =>
    supabase.from('learning_object_relations')
      .select('parent_object_id')
      .eq('child_object_id', moduleId).eq('relation_type','contains')
      .order('parent_object_id').range(from, to).abortSignal(signal));
  const parentIds = [...new Set(parents.map(relation => relation.parent_object_id))];
  if (!parentIds.length) return [];
  return readAllPages((from, to) => supabase.from('curricular_units')
          .select('id,slug,title,metadata,courses!inner(slug,published,status)')
          .in('learning_object_id', parentIds)
          .eq('published',true).eq('status','active').eq('courses.published',true).eq('courses.status','active')
          .order('title').order('id').range(from, to).abortSignal(signal));
}

export type StudyModuleDetail = {
  module: NonNullable<Awaited<ReturnType<typeof getModule>>>;
  items: Awaited<ReturnType<typeof getModuleItems>>;
  units: Awaited<ReturnType<typeof getModuleUnits>>;
};
