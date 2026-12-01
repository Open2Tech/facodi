import { describe, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from '@/shared/test/mswServer';
import { getEnv } from '@/shared/config/env';
import { listLinkedCatalogAssetGroups } from './linkedCatalogAssets.api';

const endpoint = `${getEnv().VITE_SUPABASE_URL}/rest/v1`;
describe('linked curricular asset batching', () => {
  it('shares requests while preserving type, order and deduplication', async () => {
    let relationRequests = 0;
    let objectRequests = 0;
    server.use(
      http.get(`${endpoint}/learning_object_relations`, ({ request }) => {
        relationRequests++;
        const params = new URL(request.url).searchParams;
        expect(params.get('parent_object_id')).toBe('eq.unit');
        expect(params.get('relation_type')).toBe('eq.contains');
        expect(params.get('limit')).toBe('600');
        return HttpResponse.json(['p2', 'm1', 'p1', 'p2', 'hidden'].map((child_object_id, position) => ({ child_object_id, position })));
      }),
      http.get(`${endpoint}/learning_objects`, ({ request }) => {
        objectRequests++;
        const params = new URL(request.url).searchParams;
        expect(params.get('object_type')).toBe('in.(playlist,module)');
        expect(params.get('published')).toBe('eq.true');
        expect(params.get('status')).toBe('in.(active,published)');
        return HttpResponse.json([
          { id: 'p1', slug: 'p1', title: 'P1', object_type: 'playlist' },
          { id: 'm1', slug: 'm1', title: 'M1', object_type: 'module' },
          { id: 'p2', slug: 'p2', title: 'P2', object_type: 'playlist' },
        ]);
      }),
    );
    const groups = await listLinkedCatalogAssetGroups('unit', ['playlist', 'module']);
    expect(groups.playlist?.map(item => item.id)).toEqual(['p2', 'p1']);
    expect(groups.module?.map(item => item.id)).toEqual(['m1']);
    expect([relationRequests, objectRequests]).toEqual([1, 1]);
  });

  it('loads public external references with either public status', async () => {
    server.use(
      http.get(`${endpoint}/learning_object_relations`, () => HttpResponse.json([
        { child_object_id: 'exam', position: 1 },
        { child_object_id: 'study', position: 2 },
        { child_object_id: 'unreleased', position: 3 },
      ])),
      http.get(`${endpoint}/learning_objects`, ({ request }) => {
        const params = new URL(request.url).searchParams;
        expect(params.get('object_type')).toBe('eq.external_resource');
        expect(params.get('published')).toBe('eq.true');
        expect(params.get('status')).toBe('in.(active,published)');
        return HttpResponse.json([
          { id: 'study', slug: 'study', title: 'Study', object_type: 'external_resource', status: 'active' },
          { id: 'exam', slug: 'exam', title: 'Exam', object_type: 'external_resource', status: 'published' },
        ]);
      }),
    );
    const groups = await listLinkedCatalogAssetGroups('unit', ['external_resource']);
    expect(groups.external_resource?.map(item => item.id)).toEqual(['exam', 'study']);
  });

  it('does not request objects without public relations', async () => {
    let objectRequests = 0;
    server.use(
      http.get(`${endpoint}/learning_object_relations`, () => HttpResponse.json([])),
      http.get(`${endpoint}/learning_objects`, () => { objectRequests++; return HttpResponse.json([]); }),
    );
    expect(await listLinkedCatalogAssetGroups('unit', ['playlist', 'module'])).toEqual({ playlist: [], module: [] });
    expect(objectRequests).toBe(0);
  });
});
