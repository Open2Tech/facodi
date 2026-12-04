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

  it('batches UC readings, playlists and modules with relation-specific reading priority', async () => {
    let relationRequests = 0;
    let objectRequests = 0;
    server.use(
      http.get(`${endpoint}/learning_object_relations`, ({ request }) => {
        relationRequests++;
        const params = new URL(request.url).searchParams;
        expect(params.get('select')).toContain('metadata');
        return HttpResponse.json([
          { child_object_id: 'p1', position: 1 },
          { child_object_id: 'r2', position: 2, metadata: { editorial_priority: 'complementary' } },
          { child_object_id: 'm1', position: 3 },
          { child_object_id: 'r1', position: 4, metadata: { editorial_priority: 'recommended' } },
          { child_object_id: 'r2', position: 5, metadata: { editorial_priority: 'recommended' } },
          { child_object_id: 'hidden', position: 6 },
        ]);
      }),
      http.get(`${endpoint}/learning_objects`, ({ request }) => {
        objectRequests++;
        const params = new URL(request.url).searchParams;
        expect(params.get('object_type')).toBe('in.(playlist,module,external_resource)');
        expect(params.get('published')).toBe('eq.true');
        expect(params.get('status')).toBe('in.(active,published)');
        return HttpResponse.json([
          { id: 'm1', slug: 'm1', title: 'M1', object_type: 'module' },
          { id: 'r1', slug: 'r1', title: 'R1', object_type: 'external_resource', source_url: 'https://example.org/r1' },
          { id: 'p1', slug: 'p1', title: 'P1', object_type: 'playlist' },
          { id: 'r2', slug: 'r2', title: 'R2', object_type: 'external_resource', source_url: 'https://example.org/r2' },
        ]);
      }),
    );
    const groups = await listLinkedCatalogAssetGroups('unit', ['playlist', 'module', 'external_resource']);
    expect(groups.playlist?.map(item => item.id)).toEqual(['p1']);
    expect(groups.module?.map(item => item.id)).toEqual(['m1']);
    expect(groups.external_resource?.map(item => [item.id, item.editorialPriority])).toEqual([
      ['r2', 'complementary'], ['r1', 'recommended'],
    ]);
    expect([relationRequests, objectRequests]).toEqual([1, 1]);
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
