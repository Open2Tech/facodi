import type { Json } from '@/integrations/supabase/types';
import { readReadingPriority, type ReadingPriority } from './readingPriority';
import { supabase } from '@/shared/api/supabase/supabaseClient';
import { getSupabaseErrorMessage } from '@/shared/api/supabase/supabaseErrors';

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


/** Read public RLS-visible links once, preserving the original relation limit and ordering. */
export async function listLinkedCatalogAssetGroups(parentId: string, types: readonly LinkedAssetType[], signal?: AbortSignal): Promise<Partial<Record<LinkedAssetType, LinkedCatalogAsset[]>>> {
  const groups: Partial<Record<LinkedAssetType, LinkedCatalogAsset[]>> = {};
  for (const type of types) groups[type] = [];
  if (!types.length) return groups;

  const { data: relations, error } = await supabase.from('learning_object_relations')
    .select('child_object_id, position, editorial_priority:metadata->>editorial_priority')
    .eq('parent_object_id', parentId)
    .eq('relation_type', 'contains')
    .order('position', { nullsFirst: false })
    .limit(600)
    .abortSignal(signal);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  const ids = [...new Set((relations ?? []).map(row => row.child_object_id))];
  if (!ids.length) return groups;

  const chunks: string[][] = [];
  for (let start = 0; start < ids.length; start += 60) chunks.push(ids.slice(start, start + 60));
  const replies = await Promise.all(chunks.map(chunk => {
    const query = supabase.from('learning_objects')
      .select('id, slug, title, description, source_url, language, metadata, objectives, object_type')
      .in('id', chunk)
      .eq('published', true)
      .in('status', ['active', 'published']);
    return (types.length === 1 ? query.eq('object_type', types[0]) : query.in('object_type', [...types])).abortSignal(signal);
  }));
  for (const reply of replies) if (reply.error) throw new Error(getSupabaseErrorMessage(reply.error));

  const assets = new Map<string, { type: LinkedAssetType; asset: LinkedCatalogAsset }>();
  for (const reply of replies) for (const object of reply.data ?? []) {
    const type = types.find(value => value === object.object_type);
    if (!type) continue;
    assets.set(object.id, { type, asset: {
      id: object.id, slug: object.slug, title: object.title,
      description: object.description, sourceUrl: object.source_url,
      language: object.language, metadata: object.metadata, objectives: object.objectives,
    } });
  }
  const seen = new Set<string>();
  for (const relation of relations ?? []) {
    const entry = assets.get(relation.child_object_id);
    if (!entry || seen.has(entry.asset.id)) continue;
    seen.add(entry.asset.id);
    groups[entry.type]!.push(entry.type === 'external_resource'
      ? { ...entry.asset, editorialPriority: readReadingPriority({ editorial_priority: relation.editorial_priority }) }
      : entry.asset);
  }
  return groups;
}
