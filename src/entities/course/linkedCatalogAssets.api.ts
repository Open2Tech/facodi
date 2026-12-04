import type { Json } from '@/integrations/supabase/types';
import { readReadingPriority, type ReadingPriority } from './readingPriority';
import { supabase } from '@/shared/api/supabase/supabaseClient';
import { readAllPages } from '@/shared/api/supabase/pagination';
import { listCommunityProgress } from './course.api';

export interface LinkedCatalogAsset {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  sourceUrl: string | null;
  language?: string | null;
  metadata?: Json | null;
  objectives?: Json | null;
  editorialPriority?: ReadingPriority;
}

export type LinkedAssetType = 'playlist' | 'collection' | 'video' | 'module' | 'document' | 'external_resource';

export async function listCommunityOverviewData(courseIds: string[], signal?: AbortSignal) {
  const relations = [];
  const ids = [...new Set(courseIds)].sort();
  for (let offset = 0; offset < ids.length; offset += 60) {
    const batch = await readAllPages((from, to) => supabase.from('learning_object_relations')
      .select('parent_object_id,child_object_id,position,child:learning_objects!learning_object_relations_child_object_id_fkey!inner(id)')
      .in('parent_object_id', ids.slice(offset, offset + 60)).eq('relation_type', 'contains')
      .eq('child.object_type', 'module').eq('child.published', true).in('child.status', ['active', 'published'])
      .order('parent_object_id').order('position', { nullsFirst: false }).order('child_object_id')
      .range(from, to).abortSignal(signal));
    relations.push(...batch);
  }
  const moduleIds = [...new Set(relations.map(row => row.child_object_id))];
  const progress = [];
  for (let offset = 0; offset < moduleIds.length; offset += 60) {
    progress.push(...await listCommunityProgress(moduleIds.slice(offset, offset + 60), signal));
  }
  return { relations, activeModules: new Set(moduleIds), progress };
}

export async function listModuleProgression(moduleId: string, signal?: AbortSignal) {
  const fields = 'id,slug,title,description,source_url,object_type,published,status';
  const relations = await readAllPages((from, to) => supabase.from('learning_object_relations')
    .select(`parent_object_id,child_object_id,relation_type,parent:learning_objects!learning_object_relations_parent_object_id_fkey(${fields}),child:learning_objects!learning_object_relations_child_object_id_fkey(${fields})`)
    .in('relation_type', ['prerequisite_of', 'correlates_with'])
    .or(`parent_object_id.eq.${moduleId},child_object_id.eq.${moduleId}`)
    .order('parent_object_id').order('child_object_id').order('relation_type')
    .range(from, to).abortSignal(signal));
  const groups = {
    prerequisites: new Map<string, LinkedCatalogAsset>(),
    nextModules: new Map<string, LinkedCatalogAsset>(),
    relatedModules: new Map<string, LinkedCatalogAsset>(),
  };
  for (const relation of relations) {
    const incoming = relation.child_object_id === moduleId;
    const object = incoming ? relation.parent : relation.child;
    if (!object || object.id === moduleId || object.object_type !== 'module' || !object.published
      || !['active', 'published'].includes(object.status)) continue;
    const group = relation.relation_type === 'correlates_with' ? groups.relatedModules
      : incoming ? groups.prerequisites : groups.nextModules;
    group.set(object.id, { id: object.id, slug: object.slug, title: object.title,
      description: object.description, sourceUrl: object.source_url });
  }
  return { prerequisites: [...groups.prerequisites.values()], nextModules: [...groups.nextModules.values()],
    relatedModules: [...groups.relatedModules.values()] };
}


/** Join only eligible children under caller RLS, with no per-parent result cap or object lookup waterfall. */
export async function listLinkedCatalogAssetGroups(parentId: string, types: readonly LinkedAssetType[], signal?: AbortSignal): Promise<Partial<Record<LinkedAssetType, LinkedCatalogAsset[]>>> {
  const groups: Partial<Record<LinkedAssetType, LinkedCatalogAsset[]>> = {};
  for (const type of types) groups[type] = [];
  if (!types.length) return groups;

  const relations = await readAllPages((from, to) => supabase.from('learning_object_relations')
    .select('child_object_id, position, metadata, child:learning_objects!learning_object_relations_child_object_id_fkey!inner(id, slug, title, description, source_url, language, metadata, objectives, object_type)')
    .eq('parent_object_id', parentId)
    .eq('relation_type', 'contains')
    .in('child.object_type', [...types])
    .eq('child.published', true)
    .in('child.status', ['active', 'published'])
    .order('position', { nullsFirst: false })
    .order('child_object_id')
    .range(from, to).abortSignal(signal));
  const seen = new Set<string>();
  for (const relation of relations) {
    const object = relation.child;
    if (!object || seen.has(object.id)) continue;
    const type = types.find(value => value === object.object_type);
    if (!type) continue;
    seen.add(object.id);
    const asset: LinkedCatalogAsset = {
      id: object.id, slug: object.slug, title: object.title,
      description: object.description, sourceUrl: object.source_url,
      language: object.language, metadata: object.metadata, objectives: object.objectives,
    };
    groups[type]!.push(type === 'external_resource'
      ? { ...asset, editorialPriority: readReadingPriority(relation.metadata) } : asset);
  }
  return groups;
}
