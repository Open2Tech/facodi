import { describe, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { listPublicResourceTopics, listResources } from '@/entities/library/library.api';
import { getEnv } from '@/shared/config/env';
import { server } from '@/shared/test/mswServer';

const endpoint = `${getEnv().VITE_SUPABASE_URL}/rest/v1/rpc`;

describe('Public Library API', () => {
  it('filters topics through the FACODI profile without changing server order', async () => {
    server.use(http.post(`${endpoint}/list_public_resource_topics_v1`, async ({ request }) => {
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
    server.use(http.post(`${endpoint}/search_public_resources_v4`, async ({ request }) => {
      body = await request.json();
      return HttpResponse.json({ total: 1, items: [{ id: 'r1', slug: 'r1' }], types: [{ value: 'video', count: 849 }] });
    }));
    const result = await listResources({ search: '  análise ', language: 'pt', page: 2, tag: 'data, "science"', area: 'technology', objectType: 'video' });
    expect(body).toEqual({ p_search: 'análise', p_language: 'pt', p_object_type: 'video', p_tag: 'data, "science"', p_area: 'technology', p_page: 2, p_page_size: 12 });
    expect(result).toEqual({ total: 1, items: [{ id: 'r1', slug: 'r1' }], types: [{ value: 'video', count: 849 }] });
  });

  it('omits empty resource filters and rejects malformed search payloads', async () => {
    let body: unknown;
    server.use(http.post(`${endpoint}/search_public_resources_v4`, async ({ request }) => {
      body = await request.json();
      return HttpResponse.json({ total: 0, items: [] });
    }));
    await expect(listResources({ search: '', language: '', page: 1 })).rejects.toThrow('inválido');
    expect(body).toEqual({ p_search: '', p_page: 1, p_page_size: 12 });
  });
});
