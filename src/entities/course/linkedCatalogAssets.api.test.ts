import { describe, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from '@/shared/test/mswServer';
import { getEnv } from '@/shared/config/env';
import { listLinkedCatalogAssetGroups, listModuleProgression, listCommunityOverviewData } from './linkedCatalogAssets.api';

const endpoint = `${getEnv().VITE_SUPABASE_URL}/rest/v1`;
const child = (id: string, object_type: string) => ({ id, slug: id, title: id, object_type });

describe('linked curricular assets', () => {
  it('reads both progression directions in one request without including hidden or duplicate modules', async () => {
    let requests = 0;
    const module = (id: string, published = true) => ({ ...child(id, 'module'), published, status: 'active' });
    server.use(http.get(`${endpoint}/learning_object_relations`, ({ request }) => {
      requests++;
      const params = new URL(request.url).searchParams;
      expect(params.get('or')).toBe('(parent_object_id.eq.current,child_object_id.eq.current)');
      expect(params.get('relation_type')).toBe('in.(prerequisite_of,correlates_with)');
      expect(params.get('select')).toContain('parent:learning_objects!');
      expect(params.get('select')).toContain('child:learning_objects!');
      return HttpResponse.json([
        { parent_object_id: 'previous', child_object_id: 'current', relation_type: 'prerequisite_of', parent: module('previous') },
        { parent_object_id: 'current', child_object_id: 'next', relation_type: 'prerequisite_of', child: module('next') },
        { parent_object_id: 'current', child_object_id: 'related', relation_type: 'correlates_with', child: module('related') },
        { parent_object_id: 'related', child_object_id: 'current', relation_type: 'correlates_with', parent: module('related') },
        { parent_object_id: 'current', child_object_id: 'private', relation_type: 'correlates_with', child: module('private', false) },
        { parent_object_id: 'hidden', child_object_id: 'current', relation_type: 'prerequisite_of', parent: null },
      ]);
    }), http.get(`${endpoint}/learning_objects`, () => { throw new Error('Object lookup waterfall must not run'); }));
    const groups = await listModuleProgression('current');
    expect(groups.prerequisites.map(row => row.id)).toEqual(['previous']);
    expect(groups.nextModules.map(row => row.id)).toEqual(['next']);
    expect(groups.relatedModules.map(row => row.id)).toEqual(['related']);
    expect(requests).toBe(1);
  });

  it('loads private community progress only for eligible, deduplicated linked modules', async () => {
    server.use(http.get(`${endpoint}/learning_object_relations`, ({ request }) => {
      const params = new URL(request.url).searchParams;
      expect(params.get('parent_object_id')).toBe('in.(course-a,course-b)');
      expect(params.get('child.object_type')).toBe('eq.module');
      expect(params.get('child.published')).toBe('eq.true');
      return HttpResponse.json([{ parent_object_id: 'course-a', child_object_id: 'module-a', position: 1 },
        { parent_object_id: 'course-b', child_object_id: 'module-a', position: 2 }]);
    }), http.post(`${endpoint}/rpc/get_my_community_progress_v1`, async ({ request }) => {
      expect(request.headers.get('Content-Profile')).toBe('facodi');
      expect(await request.json()).toEqual({ p_module_ids: ['module-a'] });
      return HttpResponse.json([{ module_id: 'module-a', status: 'in_progress' }]);
    }), http.get(`${endpoint}/learning_objects`, () => { throw new Error('Object lookup waterfall must not run'); }));
    const result = await listCommunityOverviewData(['course-b', 'course-a', 'course-a']);
    expect(result.activeModules).toEqual(new Set(['module-a']));
    expect(result.progress).toMatchObject([{ module_id: 'module-a', status: 'in_progress' }]);
  });

  it('loads progress for a large pathway set in one request', async () => {
    const moduleIds = Array.from({ length: 121 }, (_, index) => `module-${index}`);
    const progressCalls: unknown[] = [];
    server.use(
      http.get(`${endpoint}/learning_object_relations`, () => HttpResponse.json(
        moduleIds.map(child_object_id => ({ parent_object_id: 'course-a', child_object_id, position: null })),
      )),
      http.post(`${endpoint}/rpc/get_my_community_progress_v1`, async ({ request }) => {
        progressCalls.push(await request.json());
        return HttpResponse.json([]);
      }),
    );

    const result = await listCommunityOverviewData(['course-a']);

    expect(progressCalls).toEqual([{ p_module_ids: moduleIds }]);
    expect(result.activeModules).toEqual(new Set(moduleIds));
    expect(result.progress).toEqual([]);
  });

  it('joins eligible children in one request, preserving type, curated order, deduplication and reading priority', async () => {
    let requests = 0;
    server.use(
      http.get(`${endpoint}/learning_object_relations`, ({ request }) => {
        requests++;
        const params = new URL(request.url).searchParams;
        expect(params.get('parent_object_id')).toBe('eq.unit');
        expect(params.get('relation_type')).toBe('eq.contains');
        expect(params.get('select')).toContain('child:learning_objects!learning_object_relations_child_object_id_fkey!inner(');
        expect(params.get('child.object_type')).toBe('in.(playlist,module,external_resource)');
        expect(params.get('child.published')).toBe('eq.true');
        expect(params.get('child.status')).toBe('in.(active,published)');
        expect(params.get('order')).toBe('position.asc.nullslast,child_object_id.asc');
        return HttpResponse.json([
          { child_object_id: 'p2', child: child('p2', 'playlist') },
          { child_object_id: 'r1', child: { ...child('r1', 'external_resource'), source_url: 'https://example.org' }, metadata: { editorial_priority: 'recommended' } },
          { child_object_id: 'm1', child: child('m1', 'module') },
          { child_object_id: 'p1', child: child('p1', 'playlist') },
          { child_object_id: 'p2', child: child('p2', 'playlist') },
          { child_object_id: 'hidden', child: null },
        ]);
      }),
      http.get(`${endpoint}/learning_objects`, () => { throw new Error('Object lookup waterfall must not run'); }),
    );
    const groups = await listLinkedCatalogAssetGroups('unit', ['playlist', 'module', 'external_resource']);
    expect(groups.playlist?.map(item => item.id)).toEqual(['p2', 'p1']);
    expect(groups.module?.map(item => item.id)).toEqual(['m1']);
    expect(groups.external_resource).toMatchObject([{ id: 'r1', sourceUrl: 'https://example.org', editorialPriority: 'recommended' }]);
    expect(requests).toBe(1);
  });

  it('continues beyond the old relation cap and never returns partial success after a failed page', async () => {
    const offsets: number[] = [];
    server.use(http.get(`${endpoint}/learning_object_relations`, ({ request }) => {
      const from = Number(new URL(request.url).searchParams.get('offset'));
      offsets.push(from);
      return HttpResponse.json(Array.from({ length: from === 0 ? 500 : 101 }, (_, i) => ({
        child_object_id: `r${from + i}`, child: child(`r${from + i}`, 'external_resource'),
      })));
    }));
    const result = await listLinkedCatalogAssetGroups('unit', ['external_resource']);
    expect(result.external_resource).toHaveLength(601);
    expect(offsets).toEqual([0, 500]);
    server.use(http.get(`${endpoint}/learning_object_relations`, ({ request }) =>
      Number(new URL(request.url).searchParams.get('offset')) === 0
        ? HttpResponse.json(Array.from({ length: 500 }, (_, i) => ({ child_object_id: `p${i}`, child: child(`p${i}`, 'playlist') })))
        : HttpResponse.json({ message: 'Materials unavailable' }, { status: 403 })));
    await expect(listLinkedCatalogAssetGroups('unit', ['playlist'])).rejects.toThrow('Materials unavailable');
  });

  it('keeps real empty states and does not query without requested types', async () => {
    server.use(http.get(`${endpoint}/learning_object_relations`, () => HttpResponse.json([])));
    expect(await listLinkedCatalogAssetGroups('unit', ['playlist', 'module'])).toEqual({ playlist: [], module: [] });
    expect(await listLinkedCatalogAssetGroups('unit', [])).toEqual({});
  });
});
