import { describe, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { getResource, getResourceContext, listChannelVideos, listContainedVideos, listFeaturedVideos, listPublicResourceTopics, listResources } from '@/entities/library/library.api';
import { getEnv } from '@/shared/config/env';
import { server } from '@/shared/test/mswServer';

const endpoint = `${getEnv().VITE_SUPABASE_URL}/rest/v1`;

describe('Public Library API', () => {
  it('filters topics through the FACODI profile without changing server order', async () => {
    server.use(http.post(`${endpoint}/rpc/list_public_resource_topics_v1`, async ({ request }) => {
      expect(request.headers.get('Content-Profile')).toBe('facodi');
      expect(await request.json()).toEqual({ p_search: 'algebra', p_language: null, p_object_type: 'video', p_area: null });
      return HttpResponse.json([{ tag: 'mathematics', item_count: 4 }, { tag: 'algebra', item_count: 6 }]);
    }));
    expect(await listPublicResourceTopics({ search: 'algebra', language: '', objectType: 'video', area: '' })).toEqual([
      { value: 'mathematics', count: 4 }, { value: 'algebra', count: 6 },
    ]);
  });

  it('searches public resources through the v4 RPC with area, search, type and tag', async () => {
    let body: unknown;
    server.use(http.post(`${endpoint}/rpc/search_public_resources_v4`, async ({ request }) => {
      body = await request.json();
      return HttpResponse.json({ total: 1, items: [{ id: 'r1', slug: 'r1' }], types: [{ value: 'video', count: 849 }] });
    }));
    const result = await listResources({ search: '  análise ', language: 'pt', page: 2, tag: 'data, "science"', area: 'technology', objectType: 'video' });
    expect(body).toEqual({ p_search: 'análise', p_language: 'pt', p_object_type: 'video', p_tag: 'data, "science"', p_area: 'technology', p_page: 2, p_page_size: 12 });
    expect(result).toEqual({ total: 1, items: [{ id: 'r1', slug: 'r1' }], types: [{ value: 'video', count: 849 }] });
  });

  it('omits empty resource filters and rejects malformed search payloads', async () => {
    let body: unknown;
    server.use(http.post(`${endpoint}/rpc/search_public_resources_v4`, async ({ request }) => {
      body = await request.json();
      return HttpResponse.json({ total: 0, items: [] });
    }));
    await expect(listResources({ search: '', language: '', page: 1 })).rejects.toThrow('inválido');
    expect(body).toEqual({ p_search: '', p_page: 1, p_page_size: 12 });
  });
});

describe('public resource details and video trails', () => {
  it('looks up the exact slug among public objects and distinguishes missing results from errors', async () => {
    server.use(http.get(`${endpoint}/learning_objects`, ({ request }) => {
      const params = new URL(request.url).searchParams;
      expect(request.headers.get('Accept-Profile')).toBe('facodi');
      expect(params.get('slug')).toBe('eq.missing');
      expect(params.get('published')).toBe('eq.true');
      expect(params.get('status')).toBe('in.(active,published)');
      return HttpResponse.json([]);
    }));
    expect(await getResource('missing')).toBeNull();
    server.use(http.get(`${endpoint}/learning_objects`, () =>
      HttpResponse.json({ code: '42501', message: 'Permission denied' }, { status: 403 })));
    await expect(getResource('missing')).rejects.toThrow('Permission denied');
  });

  it('uses the same approved, published trail filters for one unit and for homepage videos', async () => {
    const video = (id: string, channel: string) => ({ position: 1, child: { id, metadata: { channel_name: channel }, source_url: null } });
    const scopes: [string | null, string | null][] = [];
    server.use(http.get(`${endpoint}/learning_object_relations`, ({ request }) => {
      const params = new URL(request.url).searchParams;
      scopes.push([params.get('parent_object_id'), params.get('limit')]);
      expect(request.headers.get('Accept-Profile')).toBe('facodi');
      expect(params.get('relation_type')).toBe('eq.contains');
      expect(params.get('metadata->>review_status')).toBe('eq.approved');
      expect(params.get('child.object_type')).toBe('eq.video');
      expect(params.get('child.published')).toBe('eq.true');
      expect(params.get('child.status')).toBe('in.(active,published)');
      expect(params.get('order')).toBe('position.asc.nullslast,child_object_id.asc');
      return HttpResponse.json([video('a', 'One'), video('b', 'One'), video('c', 'Two')]);
    }));
    expect((await listContainedVideos('unit-lo')).map(item => item.id)).toEqual(['a', 'b', 'c']);
    expect((await listFeaturedVideos(5)).map(item => item.id)).toEqual(['a', 'c']);
    expect(scopes).toEqual([['eq.unit-lo', null], [null, '120']]);
  });

  it('resolves units and their first trail in one read, preserving order and nullable fields', async () => {
    const unit = {
      id: 'u', slug: null, title: 'Calculus', code: null, ects: 6, year: null, semester: 1,
      learning_object_id: 'unit-lo', courses: { slug: 'lei', title: 'Computing', code: null },
    };
    const video = { id: 'video', slug: 'current', title: 'Current', metadata: { duration_seconds: 100 } };
    const payload = {
      units: [unit, { ...unit, id: 'other', slug: 'geometry', title: 'Geometry', learning_object_id: 'other-lo' }],
      trail: { total: 12, position: 0, start: 0, items: [video, { ...video, id: 'next', slug: 'next', title: 'Next' }] },
    };
    let calls = 0;
    server.use(http.post(`${endpoint}/rpc/get_public_resource_context_v2`, async ({ request }) => {
      calls++;
      expect(request.headers.get('Content-Profile')).toBe('facodi');
      expect(await request.json()).toEqual({ p_resource_id: 'video' });
      return HttpResponse.json(payload);
    }));
    const context = await getResourceContext({ id: 'video', object_type: 'video' });
    expect(context).toEqual({ redirect: null, ...payload });
    expect(calls).toBe(1);
  });

  it('redirects public course and unit mirrors to their own pages', async () => {
    server.use(
      http.get(`${endpoint}/courses`, ({ request }) => {
        const params = new URL(request.url).searchParams;
        expect(params.get('learning_object_id')).toBe('eq.c');
        expect(params.get('published')).toBe('eq.true');
        expect(params.get('status')).toBe('eq.active');
        return HttpResponse.json([{ slug: 'lei' }]);
      }),
      http.get(`${endpoint}/curricular_units`, ({ request }) => {
        const params = new URL(request.url).searchParams;
        expect(params.get('learning_object_id')).toBe('eq.u');
        expect(params.get('published')).toBe('eq.true');
        expect(params.get('status')).toBe('eq.active');
        expect(params.get('courses.published')).toBe('eq.true');
        expect(params.get('courses.status')).toBe('eq.active');
        return HttpResponse.json([{ slug: 'calc', courses: { slug: 'lei' } }]);
      }),
    );
    expect((await getResourceContext({ id: 'c', object_type: 'course' })).redirect).toBe('/courses/lei');
    expect((await getResourceContext({ id: 'u', object_type: 'curricular_unit' })).redirect).toBe('/courses/lei/units/calc');
  });

  it('distinguishes empty context from backend errors and malformed rows', async () => {
    const url = `${endpoint}/rpc/get_public_resource_context_v2`;
    const empty = { units: [], trail: { total: 0, position: null, start: 0, items: [] } };
    server.use(http.post(url, () => HttpResponse.json(empty)));
    expect(await getResourceContext({ id: 'v', object_type: 'video' })).toEqual({ redirect: null, ...empty });

    server.use(http.post(url, () =>
      HttpResponse.json({ code: '42501', message: 'Permission denied' }, { status: 403 })));
    await expect(getResourceContext({ id: 'v', object_type: 'video' })).rejects.toThrow('Permission denied');

    server.use(http.post(url, () => HttpResponse.json({ units: [], trail: { total: 1, position: null, start: 0, items: [{ id: 'v' }] } })));
    await expect(getResourceContext({ id: 'v', object_type: 'video' })).rejects.toHaveProperty('name', 'ZodError');
  });

  it('finds other public videos by the same channel in stable order', async () => {
    server.use(http.get(`${endpoint}/learning_objects`, ({ request }) => {
      const params = new URL(request.url).searchParams;
      expect(params.get('metadata->>channel_name')).toBe('eq.Khan Academy');
      expect(params.get('id')).toBe('neq.current');
      expect(params.get('object_type')).toBe('eq.video');
      expect(params.get('published')).toBe('eq.true');
      expect(params.get('status')).toBe('in.(active,published)');
      expect(params.get('order')).toBe('title.asc,id.asc');
      expect(params.get('limit')).toBe('4');
      return HttpResponse.json([{ id: 'other' }]);
    }));
    expect(await listChannelVideos('Khan Academy', 'current')).toEqual([{ id: 'other' }]);
  });
});
