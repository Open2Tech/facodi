import { describe, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { listCultureFacets, listCultureResources } from '@/entities/culture/culture.api';
import { getEnv } from '@/shared/config/env';
import { server } from '@/shared/test/mswServer';

const endpoint = `${getEnv().VITE_SUPABASE_URL}/rest/v1/learning_objects`;

describe('public Cultura Data API contract', () => {
  it('includes both cultural video sources without selecting private provenance', async () => {
    server.use(http.get(endpoint, ({ request }) => {
      const params = new URL(request.url).searchParams;
      expect(params.get('source_type')).toBe('in.(tube,youtube)');
      expect(params.get('object_type')).toBe('eq.video');
      expect(params.get('published')).toBe('eq.true');
      expect(params.get('status')).toBe('in.(active,published)');
      expect(params.get('metadata')).toBe('cs.{"culture":{"version":1,"theme":"lusophony"}}');
      expect(params.get('select')).toBe('id,slug,title,language,description,metadata,source_url');
      expect(params.get('or')).toBe('(title.ilike."%morna,samba%",description.ilike."%morna,samba%")');
      return HttpResponse.json([{ id: 'tube-1' }, { id: 'youtube-1' }], {
        headers: { 'Content-Range': '0-1/2' },
      });
    }));
    expect(await listCultureResources({ page: 1, search: 'morna,samba', theme: 'lusophony' }))
      .toEqual({ items: [{ id: 'tube-1' }, { id: 'youtube-1' }], total: 2 });
  });

  it('applies country and collection to the public query before pagination', async () => {
    server.use(http.get(endpoint, ({ request }) => {
      const params = new URL(request.url).searchParams;
      expect(params.get('metadata')).toBe('cs.{"culture":{"version":1,"theme":"arts","country_codes":["PT"],"collection_title":"A, B"}}');
      expect(params.get('published')).toBe('eq.true');
      expect(params.get('order')).toBe('title.asc,id.asc');
      expect(params.get('offset')).toBe('12');
      return HttpResponse.json([], { headers: { 'Content-Range': '*/0' } });
    }));
    expect(await listCultureResources({ page: 2, search: '', theme: 'arts', country: 'PT', collection: 'A, B' }))
      .toEqual({ items: [], total: 0 });
  });

  it('reads only public cultural facet projections', async () => {
    server.use(http.get(endpoint, ({ request }) => {
      const params = new URL(request.url).searchParams;
      expect(params.get('source_type')).toBe('in.(tube,youtube)');
      expect(params.get('published')).toBe('eq.true');
      expect(params.get('status')).toBe('in.(active,published)');
      expect(params.get('object_type')).toBe('eq.video');
      expect(params.get('metadata')).toBe('cs.{"culture":{"version":1}}');
      expect(params.get('select')).toBe('country_codes:metadata->culture->country_codes,collection:metadata->culture->>collection_title');
      return HttpResponse.json([{ country_codes: ['PT'], collection: 'UNESCO' }]);
    }));
    expect(await listCultureFacets()).toEqual({ countries: ['PT'], collections: ['UNESCO'] });
  });
});
