import { describe, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from '@/shared/test/mswServer';
import { getEnv } from '@/shared/config/env';
import { getModule, getModuleItems, getModuleUnits, listPublicFormulaReferences, moduleResourcePath } from '@/entities/module/module.api';

const endpoint = `${getEnv().VITE_SUPABASE_URL}/rest/v1`;

describe('public module visibility', () => {
  it('loads published modules and both publicly visible child statuses, keeping curated order', async () => {
    server.use(
      http.get(`${endpoint}/learning_objects`, ({ request }) => {
        const params = new URL(request.url).searchParams;
        expect(request.headers.get('Accept-Profile')).toBe('facodi');
        expect(params.get('published')).toBe('eq.true');
        expect(params.get('status')).toBe('in.(active,published)');
        if (params.has('slug')) {
          expect(params.get('object_type')).toBe('eq.module');
          expect(params.get('select')).toBe('id,slug,title,description,source_url,language,tags,metadata,objectives');
          return HttpResponse.json({ id: 'm1', slug: 'published-module', title: 'Module', metadata: {}, objectives: ['Understand the topic', 'Apply the concept'] });
        }
        throw new Error('Child object lookup waterfall must not run');
      }),
      http.get(`${endpoint}/learning_object_relations`, ({ request }) => {
        const params = new URL(request.url).searchParams;
        expect(params.get('relation_type')).toBe('eq.contains');
        if (params.has('parent_object_id')) {
          expect(params.get('parent_object_id')).toBe('eq.m1');
          expect(params.get('select')).toContain('child:learning_objects!learning_object_relations_child_object_id_fkey!inner(');
          expect(params.get('select')).toContain('author:metadata->author,publication_year:metadata->publication_year');
          expect(params.get('select')).not.toContain('source_url,language,metadata');
          expect(params.get('child.published')).toBe('eq.true');
          expect(params.get('child.status')).toBe('in.(active,published)');
          return HttpResponse.json([
            { child_object_id: 'child-2', position: 1, child: { id: 'child-2', slug: 'reading-2', object_type: 'document', title: 'Second' }, metadata: { editorial_priority: 'recommended' } },
            { child_object_id: 'child-1', position: 2, child: { id: 'child-1', slug: 'video-1', object_type: 'video', title: 'First' } },
          ]);
        }
        expect(params.get('child_object_id')).toBe('eq.m1');
        return HttpResponse.json([]);
      }),
    );
    const module = await getModule('published-module');
    expect(module?.slug).toBe('published-module');
    expect(module?.objectives).toEqual(['Understand the topic', 'Apply the concept']);
    const items = await getModuleItems(module!.id);
    expect(items.map(item => item.id)).toEqual(['child-2', 'child-1']);
    expect(items.map(item => item.editorialPriority)).toEqual(['recommended', undefined]);
    expect(await getModuleUnits(module!.id)).toEqual([]);
  });

  it('does not request relations for a missing or unpublished module', async () => {
    let requestedRelations = false;
    server.use(
      http.get(`${endpoint}/learning_objects`, () => HttpResponse.json(null)),
      http.get(`${endpoint}/learning_object_relations`, () => {
        requestedRelations = true;
        return HttpResponse.json([]);
      }),
    );
    expect(await getModule('missing')).toBeNull();
    expect(requestedRelations).toBe(false);
  });

  it('only lists published formula reference modules', async () => {
    server.use(http.get(`${endpoint}/learning_objects`, ({ request }) => {
      const params = new URL(request.url).searchParams;
      expect(params.get('published')).toBe('eq.true');
      expect(params.get('object_type')).toBe('eq.module');
      expect(params.get('status')).toBe('in.(active,published)');
      expect(params.get('metadata->>resource_kind')).toBe('eq.formula_reference');
      return HttpResponse.json([{ id: 'm', slug: 'formulas', title: 'Formulas', metadata: { resource_kind: 'formula_reference', formulas: [{ id: 'f', title: 'Area', category: 'Geometry', latex: 'A=1' }] } }]);
    }));
    expect(await listPublicFormulaReferences()).toEqual([{ id: 'm', slug: 'formulas', title: 'Formulas', formulas: [{ id: 'f', title: 'Area', category: 'Geometry', latex: 'A=1' }] }]);
  });

  it('preserves deep links for module and ordinary resource URLs', () => {
    expect(moduleResourcePath('module', 'a b')).toBe('/modules/a%20b');
    expect(moduleResourcePath('video', 'a b')).toBe('/resources/a%20b');
  });
});
