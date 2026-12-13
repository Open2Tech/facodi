import { describe, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from '@/shared/test/mswServer';
import { getObjectTypeFacets, changePublication, getCatalogCounts, getOverview, getCourse, listCourseUnits, getCourseCoverage, getResource, getResourceContext, getUnit, getUnitFacets, listChannelVideos, listContainedVideos, listFeaturedVideos, listPublicCourses, listPublicResourceTopics, listUnitOutcomes, listEditorial, listResources, listTopics, listUnits, saveContent } from '@/entities/course/course.api';
import { getEnv } from '@/shared/config/env';
import { listCultureFacets, listCultureResources, listCommunityProgress, listCommunityReviewResults, saveCommunityReviewResult, setCommunityProgress } from '@/entities/course/course.api';

const endpoint = `${getEnv().VITE_SUPABASE_URL}/rest/v1`;
describe('FACODI Data API contract', () => {
  it('preserves private progress RPC arguments including the optional completion flag', async () => {
    const writes: unknown[] = [];
    server.use(
      http.post(`${endpoint}/rpc/get_my_community_progress_v1`, async ({ request }) => {
        expect(request.headers.get('Content-Profile')).toBe('facodi');
        expect(await request.json()).toEqual({ p_module_ids: ['module-a', 'module-b'] });
        return HttpResponse.json([{ module_id: 'module-a', status: 'in_progress', completed_at: null, updated_at: '2026-12-01' }]);
      }),
      http.post(`${endpoint}/rpc/set_my_community_progress_v1`, async ({ request }) => {
        expect(request.headers.get('Content-Profile')).toBe('facodi');
        writes.push(await request.json());
        return new HttpResponse(null, { status: 204 });
      }),
    );
    expect(await listCommunityProgress(['module-a', 'module-b'])).toEqual([
      { module_id: 'module-a', status: 'in_progress', completed_at: null, updated_at: '2026-12-01' },
    ]);
    await setCommunityProgress('module-a');
    await setCommunityProgress('module-a', false);
    await setCommunityProgress('module-b', true);
    expect(writes).toEqual([
      { p_module_id: 'module-a' },
      { p_module_id: 'module-a', p_completed: false },
      { p_module_id: 'module-b', p_completed: true },
    ]);
  });
  it('propagates private progress read and write errors', async () => {
    server.use(
      http.post(`${endpoint}/rpc/get_my_community_progress_v1`, () => HttpResponse.json({ message: 'Progress unavailable' }, { status: 500 })),
      http.post(`${endpoint}/rpc/set_my_community_progress_v1`, () => HttpResponse.json({ message: 'Progress denied' }, { status: 403 })),
    );
    await expect(listCommunityProgress(['module-a'])).rejects.toThrow('Progress unavailable');
    await expect(setCommunityProgress('module-a', false)).rejects.toThrow('Progress denied');
  });
  it('preserves private review filtering, ordering and per-course upserts through the FACODI profile', async () => {
    const summary = { question_count: 3, correct_count: 2, missed_module_ids: ['module-b'] };
    const result = { course_id: 'course-a', ...summary, updated_at: '2026-12-01T00:00:00.000Z' };
    let writes = 0;
    server.use(
      http.get(`${endpoint}/community_review_results`, ({ request }) => {
        const params = new URL(request.url).searchParams;
        expect(request.headers.get('Accept-Profile')).toBe('facodi');
        expect(params.get('select')).toBe('course_id,question_count,correct_count,missed_module_ids,updated_at');
        expect(params.get('user_id')).toBe('eq.user-a');
        expect(params.get('order')).toBe('updated_at.desc');
        return HttpResponse.json([result]);
      }),
      http.post(`${endpoint}/community_review_results`, async ({ request }) => {
        writes++;
        expect(request.headers.get('Content-Profile')).toBe('facodi');
        expect(request.headers.get('Prefer')).toContain('resolution=merge-duplicates');
        expect(new URL(request.url).searchParams.get('on_conflict')).toBe('user_id,course_id');
        const body = await request.json() as Record<string, unknown>;
        expect(body).toEqual({ user_id: 'user-a', course_id: 'course-a', ...summary, updated_at: expect.any(String) });
        expect(new Date(String(body.updated_at)).toISOString()).toBe(body.updated_at);
        return new HttpResponse(null, { status: 201 });
      }),
    );
    expect(await listCommunityReviewResults('user-a')).toEqual([result]);
    await saveCommunityReviewResult('user-a', 'course-a', summary);
    expect(writes).toBe(1);
  });
  it('surfaces review read and write failures without reporting success', async () => {
    server.use(
      http.get(`${endpoint}/community_review_results`, () =>
        HttpResponse.json({ message: 'Reviews unavailable', code: '57014' }, { status: 500 })),
      http.post(`${endpoint}/community_review_results`, () =>
        HttpResponse.json({ message: 'Review write denied', code: '42501' }, { status: 403 })),
    );
    await expect(listCommunityReviewResults('user-a')).rejects.toThrow('Reviews unavailable');
    await expect(saveCommunityReviewResult('user-a', 'course-a', {
      question_count: 1, correct_count: 1, missed_module_ids: [],
    })).rejects.toThrow('Review write denied');
  });
  it('retains the coverage view, outcome bounds and topic RPC contracts through the shared client', async () => {
    server.use(
      http.get(`${endpoint}/course_unit_content_coverage`, ({ request }) => {
        const params = new URL(request.url).searchParams;
        expect(request.headers.get('Accept-Profile')).toBe('facodi');
        expect(params.get('course_id')).toBe('eq.course-a');
        expect(params.get('order')).toBe('curricular_unit_id.asc');
        return HttpResponse.json([{ curricular_unit_id: 'unit-a', video_count: 2, reading_count: 1, coverage_status: 'covered' }]);
      }),
      http.get(`${endpoint}/learning_outcomes`, ({ request }) => {
        const params = new URL(request.url).searchParams;
        expect(request.headers.get('Accept-Profile')).toBe('facodi');
        expect(params.get('learning_object_id')).toBe('eq.object-a');
        expect(params.get('select')).toBe('id,statement,position,metadata');
        expect(params.get('limit')).toBe('12');
        expect(params.get('order')).toBe('position.asc.nullslast,id.asc');
        return HttpResponse.json([{ id: 'outcome-a', statement: 'Explain the topic', position: 1 }]);
      }),
      http.post(`${endpoint}/rpc/list_public_resource_topics_v1`, async ({ request }) => {
        expect(request.headers.get('Content-Profile')).toBe('facodi');
        expect(await request.json()).toEqual({ p_search: 'algebra', p_language: null, p_object_type: 'video', p_area: null });
        return HttpResponse.json([{ tag: 'mathematics', item_count: 4 }]);
      }),
    );
    expect(await getCourseCoverage('course-a')).toEqual([{ curricular_unit_id: 'unit-a', video_count: 2, reading_count: 1, coverage_status: 'covered' }]);
    expect(await listUnitOutcomes('object-a')).toEqual([{ id: 'outcome-a', statement: 'Explain the topic', position: 1 }]);
    expect(await listPublicResourceTopics({ search: 'algebra', language: '', objectType: 'video', area: '' })).toEqual([{ value: 'mathematics', count: 4 }]);
  });
  it('surfaces coverage failures instead of displaying an empty successful result', async () => {
    server.use(http.get(`${endpoint}/course_unit_content_coverage`, () =>
      HttpResponse.json({ message: 'Coverage unavailable', code: '57014' }, { status: 500 })));
    await expect(getCourseCoverage('course-a')).rejects.toThrow('Coverage unavailable');
  });
  it('uses the grouped public course catalogue with the FACODI profile', async () => {
    server.use(http.post(`${endpoint}/rpc/list_public_course_catalog_v1`, ({ request }) => {
      expect(request.headers.get('Content-Profile')).toBe('facodi');
      return HttpResponse.json([{ course: { id: 'c1', slug: 'lesti' }, unit_count: 43 }]);
    }));
    expect(await listPublicCourses()).toEqual([{ id: 'c1', slug: 'lesti', unit_count: 43 }]);
  });

  it('uses embedded counts with an older schema that lacks the grouped catalogue', async () => {
    server.use(http.post(`${endpoint}/rpc/list_public_course_catalog_v1`, () =>
      HttpResponse.json({ code: 'PGRST202' }, { status: 404 })));
    server.use(http.get(`${endpoint}/courses`, ({ request }) => {
      const url = new URL(request.url);
      expect(request.headers.get('Accept-Profile')).toBe('facodi');
      expect(url.searchParams.get('select')).toBe('*,curricular_units(count)');
      expect(url.searchParams.get('published')).toBe('eq.true');
      expect(url.searchParams.get('status')).toBe('eq.active');
      expect(url.searchParams.get('curricular_units.status')).toBe('eq.active');
      expect(url.searchParams.get('limit')).toBe('500');
      return HttpResponse.json([{ id: 'c1', slug: 'lesti', curricular_units: [{ count: 43 }] }, { id: 'c2', slug: 'new', curricular_units: [] }]);
    }));
    expect(await listPublicCourses()).toEqual([{ id: 'c1', slug: 'lesti', unit_count: 43 }, { id: 'c2', slug: 'new', unit_count: 0 }]);
  });
  it('loads the public course without waiting for its units, preserving its optional public mirror', async () => {
    let requests = 0;
    server.use(http.get(`${endpoint}/courses`, ({ request }) => {
      requests++;
      const params = new URL(request.url).searchParams;
      expect(request.headers.get('Accept-Profile')).toBe('facodi');
      expect(params.get('published')).toBe('eq.true');
      expect(params.get('status')).toBe('eq.active');
      expect(params.get('select')).not.toContain('curricular_units');
      expect(params.get('resource.published')).toBe('eq.true');
      expect(params.get('resource.status')).toBe('in.(active,published)');
      expect(params.get('select')).toContain('resource:learning_objects!courses_learning_object_id_fkey(*)');
      expect(params.get('select')).not.toContain('!inner');
      if (params.get('slug') === 'eq.missing') return HttpResponse.json(null);
      return HttpResponse.json({
        id: 'course-id', title: 'Math', learning_object_id: 'mirror',
        resource: params.get('slug') === 'eq.hidden' ? null : { id: 'mirror', title: 'Mirror', published: true },
      });
    }));
    const result = await getCourse('math');
    expect(result?.course).toEqual({ id: 'course-id', title: 'Math', learning_object_id: 'mirror' });
    expect(result?.resource).toMatchObject({ id: 'mirror' });
    expect((await getCourse('hidden'))?.resource).toBeNull();
    expect(await getCourse('missing')).toBeNull();
    expect(requests).toBe(3);
  });
  it('loads every public unit in stable pages, without transferring the embedded course', async () => {
    const offsets: string[] = [];
    server.use(http.get(`${endpoint}/curricular_units`, ({ request }) => {
      const params = new URL(request.url).searchParams;
      expect(params.get('published')).toBe('eq.true');
      expect(params.get('status')).toBe('eq.active');
      expect(params.get('courses.slug')).toBe('eq.math');
      expect(params.get('courses.published')).toBe('eq.true');
      expect(params.get('courses.status')).toBe('eq.active');
      expect(params.get('order')).toBe('position.asc.nullslast,title.asc,id.asc');
      offsets.push(params.get('offset'));
      const from = Number(params.get('offset'));
      return HttpResponse.json(Array.from({ length: from === 0 ? 500 : 1 }, (_, i) => ({
        id: `u${from + i}`, published: true, status: 'active', courses: { slug: 'math' },
      })));
    }));
    const units = await listCourseUnits('math');
    expect(units).toHaveLength(501);
    expect(units[500]).toEqual({ id: 'u500', published: true, status: 'active' });
    expect(offsets).toEqual(['0', '500']);
  });
  it('filters resources to published objects in active or published states', async () => {
    server.use(http.get(`${endpoint}/learning_objects`, ({ request }) => {
      const url = new URL(request.url);
      expect(url.searchParams.get('published')).toBe('eq.true');
      expect(url.searchParams.get('status')).toBe('in.(active,published)');
      return HttpResponse.json(null);
    }));
    expect(await getResource('missing')).toBeNull();
  });
  it('lists only active units whose parent course is public', async () => {
    server.use(http.get(`${endpoint}/curricular_units`, ({ request }) => {
      const url = new URL(request.url);
      expect(request.headers.get('Accept-Profile')).toBe('facodi');
      expect(url.searchParams.get('select')).toContain('courses!inner(');
      expect(url.searchParams.get('status')).toBe('eq.active');
      expect(url.searchParams.get('courses.published')).toBe('eq.true');
      expect(url.searchParams.get('courses.status')).toBe('eq.active');
      expect(url.searchParams.get('published')).toBe('eq.true');
      return HttpResponse.json([], { headers: { 'Content-Range': '0-0/0' } });
    }));
    expect(await listUnits({ search: '', language: '', page: 1 })).toEqual({ items: [], total: 0 });
  });
  it('filters units by course, year, semester and a quoted title-or-code search in curriculum order', async () => {
    server.use(http.get(`${endpoint}/curricular_units`, ({ request }) => {
      const url = new URL(request.url);
      expect(url.searchParams.get('courses.slug')).toBe('eq.lesti');
      expect(url.searchParams.get('year')).toBe('eq.2');
      expect(url.searchParams.get('semester')).toBe('eq.3');
      expect(url.searchParams.get('or')).toBe('(title.ilike."%a,b\\\\%%",code.ilike."%a,b\\\\%%")');
      expect(url.searchParams.get('order')).toBe('year.asc.nullslast,semester.asc.nullslast,position.asc.nullslast,title.asc,id.asc');
      return HttpResponse.json([], { headers: { 'Content-Range': '0-0/0' } });
    }));
    expect(await listUnits({ search: 'a,b%', language: '', page: 1, course: 'lesti', year: 2, semester: 3 })).toEqual({ items: [], total: 0 });
  });
  it('builds exact unit facets from grouped public units in one request', async () => {
    let calls = 0;
    server.use(http.post(`${endpoint}/rpc/get_public_unit_facet_groups_v1`, ({ request }) => {
      calls++;
      expect(request.headers.get('Content-Profile')).toBe('facodi');
      return HttpResponse.json([
        {course_slug:'lesti',course_label:'LESTI',year:1,semester:2,item_count:2001},
        {course_slug:'lesti',course_label:'LESTI',year:1,semester:1,item_count:1},
        {course_slug:'lesti',course_label:'LESTI',year:2,semester:3,item_count:1},
      ]);
    }));
    const facets = await getUnitFacets();
    expect(facets.total).toBe(2003);
    expect(facets.courses).toEqual([{value:'lesti',label:'LESTI',count:2003}]);
    expect(facets.years.map(option => [option.value, option.count])).toEqual([[1,2002],[2,1]]);
    expect(facets.semesterYears).toEqual({1:[1],2:[1],3:[2]});
    expect(calls).toBe(1);
  });
  it('does not mask public facet permission failures', async () => {
    server.use(http.post(`${endpoint}/rpc/get_public_unit_facet_groups_v1`, () => HttpResponse.json({code:'42501',message:'Denied'},{status:403})));
    await expect(getUnitFacets()).rejects.toThrow();
  });
  it('resolves a unit and ordered course outline in a single public request', async () => {
    let requests = 0;
    server.use(
      http.get(`${endpoint}/courses`, ({ request }) => {
        requests++;
        const params = new URL(request.url).searchParams;
        expect(params.get('published')).toBe('eq.true');
        expect(params.get('status')).toBe('eq.active');
        expect(params.get('outline.status')).toBe('eq.active');
        expect(params.get('selected.status')).toBe('eq.active');
        expect(params.get('outline.published')).toBe('eq.true');
        expect(params.get('selected.published')).toBe('eq.true');
        expect(params.get('outline.order')).toBe('year.asc.nullslast,semester.asc.nullslast,position.asc.nullslast,title.asc,id.asc');
        expect(params.get('select')).toContain('outline:curricular_units(id,slug,title,code,ects,ects_pending:metadata->ects_requires_fchs_confirmation,year,semester,position)');
        expect(params.get('select')).toContain('selected:curricular_units(*,learning_objects(id,slug,title,published,status,metadata))');
        if (params.get('slug') !== 'eq.lesti') return HttpResponse.json(null);
        return HttpResponse.json({
          id: 'c1', slug: 'lesti',
          outline: [{ id: 'u1', slug: 'a', ects_pending: true }, { id: 'u2', slug: 'b', ects_pending: null }, { id: 'u3', slug: 'b', ects_pending: false }],
          selected: params.get('selected.slug') === 'eq.b'
            ? [{ id: 'u3', slug: 'b', title: 'Duplicate' }, { id: 'u2', slug: 'b', title: 'B', published: true }]
            : [],
        });
      }),
    );
    expect(await getUnit('other', 'b')).toBeNull();
    expect(await getUnit('lesti', 'missing')).toBeNull();
    const result = await getUnit('lesti', 'b');
    expect(result?.course).toEqual({ id: 'c1', slug: 'lesti' });
    expect(result?.unit).toMatchObject({ id: 'u2', title: 'B', published: true });
    expect(result?.outline.map(item => item.id)).toEqual(['u1', 'u2', 'u3']);
    expect(result?.outline.map(item => item.ects_pending)).toEqual([true, null, false]);
    expect(requests).toBe(3);
  });
  it('includes both cultural video sources without widening the public publication boundary', async () => {
    server.use(http.get(`${endpoint}/learning_objects`, ({ request }) => {
      const params = new URL(request.url).searchParams;
      expect(params.get('source_type')).toBe('in.(tube,youtube)');
      expect(params.get('object_type')).toBe('eq.video');
      expect(params.get('published')).toBe('eq.true');
      expect(params.get('status')).toBe('in.(active,published)');
      expect(params.get('metadata')).toBe('cs.{"culture":{"version":1,"theme":"lusophony"}}');
      expect(params.get('or')).toContain('title.ilike.');
      return HttpResponse.json([{ id: 'tube-1' }, { id: 'youtube-1' }], {
        headers: { 'Content-Range': '0-1/2' },
      });
    }));
    expect(await listCultureResources({ page: 1, search: 'morna', theme: 'lusophony' }))
      .toEqual({ items: [{ id: 'tube-1' }, { id: 'youtube-1' }], total: 2 });
  });
  it('applies country and collection to the public query before pagination', async () => {
    server.use(http.get(`${endpoint}/learning_objects`, ({ request }) => {
      const params = new URL(request.url).searchParams;
      expect(params.get('metadata')).toBe('cs.{"culture":{"version":1,"theme":"arts","country_codes":["PT"],"collection_title":"A, B"}}');
      expect(params.get('published')).toBe('eq.true');
      expect(params.get('offset')).toBe('12');
      return HttpResponse.json([], { headers: { 'Content-Range': '*/0' } });
    }));
    expect(await listCultureResources({ page: 2, search: '', theme: 'arts', country: 'PT', collection: 'A, B' })).toEqual({items: [], total: 0});
  });
  it('reads only public cultural facet projections', async () => {
    server.use(http.get(`${endpoint}/learning_objects`, ({request}) => {
      const p = new URL(request.url).searchParams;
      expect(p.get('source_type')).toBe('in.(tube,youtube)');
      expect(p.get('published')).toBe('eq.true');
      expect(p.get('status')).toBe('in.(active,published)');
      expect(p.get('object_type')).toBe('eq.video');
      expect(p.get('metadata')).toBe('cs.{"culture":{"version":1}}');
      expect(p.get('select')).toBe('country_codes:metadata->culture->country_codes,collection:metadata->culture->>collection_title');
      return HttpResponse.json([{ country_codes: ['PT'], collection: 'UNESCO' }]);
    }));
    expect(await listCultureFacets()).toEqual({ countries: ['PT'], collections: ['UNESCO'] });
  });
  it('searches public resources through the v4 RPC with area, search, type and tag', async () => {
    let body: Record<string, unknown> = {};
    server.use(http.post(`${endpoint}/rpc/search_public_resources_v4`, async ({ request }) => {
      body = await request.json() as Record<string, unknown>;
      return HttpResponse.json({ total: 1, items: [{ id: 'r1', slug: 'r1' }], types: [{ value: 'video', count: 849 }] });
    }));
    const result = await listResources({ search: '  análise ', language: 'pt', page: 2, tag: 'data, "science"', area: 'technology', objectType: 'video' });
    expect(body).toEqual({ p_search: 'análise', p_language: 'pt', p_object_type: 'video', p_tag: 'data, "science"', p_area: 'technology', p_page: 2, p_page_size: 12 });
    expect(result).toEqual({ total: 1, items: [{ id: 'r1', slug: 'r1' }], types: [{ value: 'video', count: 849 }] });
  });
  it('omits empty resource filters and rejects malformed search payloads', async () => {
    let body: Record<string, unknown> = {};
    server.use(http.post(`${endpoint}/rpc/search_public_resources_v4`, async ({ request }) => {
      body = await request.json() as Record<string, unknown>;
      return HttpResponse.json({ total: 0, items: [] });
    }));
    await expect(listResources({ search: '', language: '', page: 1 })).rejects.toThrow('inválido');
    expect(body).toEqual({ p_search: '', p_page: 1, p_page_size: 12 });
  });
  it('loads all four catalogue counts in one RPC', async () => {
    let requests = 0;
    let extraRequests = 0;
    server.use(
      http.post(`${endpoint}/rpc/get_public_catalog_counts_v1`, ({ request }) => {
        requests++;
        expect(request.headers.get('Content-Profile')).toBe('facodi');
        return HttpResponse.json([{ courses: 2, units: 5, resources: 9, videos: 4 }]);
      }),
      http.head(`${endpoint}/:table`, () => { extraRequests++; return new HttpResponse(null); }),
    );
    expect(await getCatalogCounts()).toEqual({ courses: 2, units: 5, resources: 9, videos: 4 });
    expect(requests).toBe(1);
    expect(extraRequests).toBe(0);
  });

  it('does not fall back after a catalogue permission failure', async () => {
    let extraRequests = 0;
    server.use(
      http.post(`${endpoint}/rpc/get_public_catalog_counts_v1`, () => HttpResponse.json({ code: '42501', message: 'Permission denied' }, { status: 403 })),
      http.head(`${endpoint}/:table`, () => { extraRequests++; return new HttpResponse(null); }),
    );
    await expect(getCatalogCounts()).rejects.toThrow();
    expect(extraRequests).toBe(0);
  });

  it('falls back to the four legacy counts only when the RPC is absent', async () => {
    const seen: string[] = [];
    server.use(http.post(`${endpoint}/rpc/get_public_catalog_counts_v1`, () => HttpResponse.json({ code: 'PGRST202', message: 'Function not found' }, { status: 404 })));
    server.use(http.head(`${endpoint}/:table`, ({ request, params }) => {
      const url = new URL(request.url);
      seen.push(String(params.table));
      expect(url.pathname).not.toContain('/rpc/');
      if (params.table === 'curricular_units') expect(url.searchParams.get('courses.published')).toBe('eq.true');
      else expect(url.searchParams.get('published')).toBe('eq.true');
      const totals: Record<string, number> = { courses: 2, curricular_units: 5, learning_objects: 9 };
      const total = url.searchParams.get('object_type') === 'eq.video' ? 4 : totals[String(params.table)];
      return new HttpResponse(null, { headers: { 'Content-Range': `*/${total}` } });
    }));
    expect(await getCatalogCounts()).toEqual({ courses: 2, units: 5, resources: 9, videos: 4 });
    expect(seen.sort()).toEqual(['courses', 'curricular_units', 'learning_objects', 'learning_objects']);
  });
  it('reads home topics from the curated library vocabulary, most frequent first', async () => {
    server.use(http.post(`${endpoint}/rpc/list_public_resource_topics_v1`, async ({ request }) => {
      expect(await request.json()).toEqual({ p_search: '' });
      return HttpResponse.json([{ tag: 'algebra', item_count: 1 }, { tag: 'logica', item_count: 2 }, { tag: 'etica', item_count: 1 }]);
    }));
    expect(await listTopics(2)).toEqual([{ tag: 'logica', count: 2 }, { tag: 'algebra', count: 1 }]);
  });
  it.each(['courses', 'curricular_units', 'learning_objects'] as const)('creates manual drafts in %s, never auto-publishing', async kind => {
    server.use(http.post(`${endpoint}/${kind}`, async ({ request }) => {
      expect(request.headers.get('Content-Profile')).toBe('facodi');
      const body = await request.json() as Record<string, unknown>;
      expect(body.status).toBe('draft');
      expect(body.published).toBe(false);
      expect(body[kind === 'learning_objects' ? 'source_type' : 'external_source']).toBe('manual');
      return HttpResponse.json({ id: 'new-id' }, { status: 201 });
    }));
    const values = { title: 'New content', slug: 'new', published: true, status: 'active' };
    if (kind === 'courses') await saveContent({ kind, values });
    else if (kind === 'curricular_units') await saveContent({ kind, values: { ...values, course_id: 'course-id' } });
    else await saveContent({ kind, values: { ...values, object_type: 'document' } });
  });
  it('filters the editorial list by status and object type and counts each status with the same scope', async () => {
    const seen: URLSearchParams[] = [];
    let countCalls = 0;
    server.use(http.post(`${endpoint}/rpc/get_editorial_status_counts_v1`, async ({ request }) => {
      countCalls++;
      expect(request.headers.get('Content-Profile')).toBe('facodi');
      expect(await request.json()).toEqual({ p_kind: 'learning_objects', p_title_pattern: '%algebra%', p_object_type: 'video' });
      return HttpResponse.json([{ draft: 380, active: 2, published: 2, archived: 2 }]);
    }));
    server.use(http.all(`${endpoint}/learning_objects`, ({ request }) => {
      const url = new URL(request.url);
      seen.push(url.searchParams);
      expect(url.searchParams.get('object_type')).toBe('eq.video');
      expect(url.searchParams.get('title')).toBe('ilike.%algebra%');
      if (request.method === 'HEAD') {
        const total = url.searchParams.get('status') === 'eq.draft' ? 380 : 2;
        return new HttpResponse(null, { headers: { 'Content-Range': `*/${total}` } });
      }
      expect(url.searchParams.get('status')).toBe('eq.draft');
      return HttpResponse.json([], { headers: { 'Content-Range': '0-0/380' } });
    }));
    const result = await listEditorial('learning_objects', { search: 'algebra', language: '', page: 1, status: 'draft', objectType: 'video' });
    expect(result.total).toBe(380);
    expect(result.statusCounts).toEqual({ draft: 380, active: 2, published: 2, archived: 2 });
    expect(seen).toHaveLength(1);
    expect(countCalls).toBe(1);
  });
  it('ignores the object type filter outside educational objects', async () => {
    server.use(http.post(`${endpoint}/rpc/get_editorial_status_counts_v1`, async ({ request }) => {
      expect(await request.json()).toEqual({ p_kind: 'courses' });
      return HttpResponse.json([{ draft: 0, active: 0, published: 0, archived: 0 }]);
    }));
    server.use(http.all(`${endpoint}/courses`, ({ request }) => {
      expect(new URL(request.url).searchParams.has('object_type')).toBe(false);
      return request.method === 'HEAD'
        ? new HttpResponse(null, { headers: { 'Content-Range': '*/0' } })
        : HttpResponse.json([], { headers: { 'Content-Range': '*/0' } });
    }));
    expect((await listEditorial('courses', { search: '', language: '', page: 1, objectType: 'video' })).total).toBe(0);
  });
  it('archives without deleting and surfaces RLS-denied or zero-row writes', async () => {
    server.use(http.patch(`${endpoint}/courses`, async ({ request }) => {
      expect(await request.json()).toEqual({ published: false, status: 'archived' });
      return HttpResponse.json({ message: 'RLS denied', code: '42501' }, { status: 403 });
    }));
    await expect(changePublication('courses', 'id', 'archive')).rejects.toThrow('RLS denied');
    server.use(http.patch(`${endpoint}/courses`, () => HttpResponse.json({ message: 'No rows returned', code: 'PGRST116' }, { status: 406 })));
    await expect(changePublication('courses', 'id', 'publish')).rejects.toThrow('No rows returned');
  });

  it('lists only approved, published videos a unit contains, in curated order', async () => {
    server.use(http.get(`${endpoint}/learning_object_relations`, ({ request }) => {
      const url = new URL(request.url);
      expect(request.headers.get('Accept-Profile')).toBe('facodi');
      expect(url.searchParams.get('parent_object_id')).toBe('eq.unit-lo');
      expect(url.searchParams.get('relation_type')).toBe('eq.contains');
      expect(url.searchParams.get('metadata->>review_status')).toBe('eq.approved');
      expect(url.searchParams.get('child.object_type')).toBe('eq.video');
      expect(url.searchParams.get('child.published')).toBe('eq.true');
      expect(url.searchParams.get('child.status')).toBe('in.(active,published)');
      expect(url.searchParams.get('order')).toBe('position.asc.nullslast,child_object_id.asc');
      return HttpResponse.json([{ position: 1, child: { id: 'v1', title: 'Limits' } }]);
    }));
    expect(await listContainedVideos('unit-lo')).toEqual([{ id: 'v1', title: 'Limits' }]);
  });

  it('features one approved trail video per channel', async () => {
    const video = (id: string, channel: string) => ({ position: 1, child: { id, metadata: { channel_name: channel }, source_url: null } });
    const parents: (string | null)[] = [];
    server.use(http.get(`${endpoint}/learning_object_relations`, ({ request }) => {
      const url = new URL(request.url);
      parents.push(url.searchParams.get('parent_object_id'));
      expect(url.searchParams.get('metadata->>review_status')).toBe('eq.approved');
      expect(url.searchParams.get('child.published')).toBe('eq.true');
      return HttpResponse.json([video('a', 'One'), video('b', 'One'), video('a', 'One'), video('c', 'Two')]);
    }));
    expect((await listFeaturedVideos(5)).map(item => item.id)).toEqual(['a', 'c']);
    expect(parents).toEqual([null]);
  });

  it('resolves a video to its public units and the first unit sequence', async () => {
    server.use(
      http.get(`${endpoint}/learning_object_relations`, ({ request }) => {
        const url = new URL(request.url);
        if (url.searchParams.has('child_object_id')) {
          expect(url.searchParams.get('child_object_id')).toBe('eq.video');
          expect(url.searchParams.get('metadata->>review_status')).toBe('eq.approved');
          return HttpResponse.json([{ parent_object_id: 'unit-lo' }, { parent_object_id: 'unit-lo' }]);
        }
        return HttpResponse.json([{ position: 1, child: { id: 'video' } }, { position: 2, child: { id: 'next' } }]);
      }),
      http.get(`${endpoint}/curricular_units`, ({ request }) => {
        const url = new URL(request.url);
        expect(url.searchParams.get('learning_object_id')).toBe('in.(unit-lo)');
        expect(url.searchParams.get('status')).toBe('eq.active');
        expect(url.searchParams.get('courses.published')).toBe('eq.true');
        return HttpResponse.json([{ id: 'u', slug: 'calc', learning_object_id: 'unit-lo', courses: { slug: 'lei' } }]);
      }),
    );
    const context = await getResourceContext({ id: 'video', object_type: 'video' });
    expect(context.redirect).toBeNull();
    expect(context.units).toHaveLength(1);
    expect(context.sequence.map(item => item.id)).toEqual(['video', 'next']);
  });

  it('redirects course and unit mirror objects to their own pages, and skips units for unlinked videos', async () => {
    server.use(
      http.get(`${endpoint}/courses`, () => HttpResponse.json({ slug: 'lei' })),
      http.get(`${endpoint}/curricular_units`, () => HttpResponse.json([{ slug: 'calc', courses: { slug: 'lei' } }])),
      http.get(`${endpoint}/learning_object_relations`, () => HttpResponse.json([])),
    );
    expect((await getResourceContext({ id: 'c', object_type: 'course' })).redirect).toBe('/courses/lei');
    expect((await getResourceContext({ id: 'u', object_type: 'curricular_unit' })).redirect).toBe('/courses/lei/units/calc');
    expect(await getResourceContext({ id: 'v', object_type: 'video' })).toEqual({ redirect: null, units: [], sequence: [] });
  });

  it('finds other public videos from the same channel', async () => {
    server.use(http.get(`${endpoint}/learning_objects`, ({ request }) => {
      const url = new URL(request.url);
      if (url.searchParams.has('metadata->>channel_name')) {
        expect(url.searchParams.get('metadata->>channel_name')).toBe('eq.Khan Academy');
        expect(url.searchParams.get('id')).toBe('neq.current');
        expect(url.searchParams.get('published')).toBe('eq.true');
        expect(url.searchParams.get('limit')).toBe('4');
        return HttpResponse.json([]);
      }
      return HttpResponse.json([]);
    }));
    expect(await listChannelVideos('Khan Academy', 'current')).toEqual([]);
  });
});


describe('administrative content overview', () => {
  it('uses a single scoped RPC and preserves the previous result shape', async () => {
    let calls = 0;
    server.use(http.post(`${endpoint}/rpc/get_admin_content_overview_v1`, ({request}) => {
      calls++;
      expect(request.headers.get('Content-Profile')).toBe('facodi');
      return HttpResponse.json(['courses','curricular_units','learning_objects'].map(kind => ({
        kind,total:8,draft:2,active:3,published_state:1,archived:2,published:4,
      })));
    }));
    expect(await getOverview()).toEqual(['courses','curricular_units','learning_objects'].map(kind => ({
      kind,total:8,draft:2,active:3,publishedState:1,archived:2,published:4,
    })));
    expect(calls).toBe(1);
  });
  it('does not fall back on authorization failures', async () => {
    server.use(http.post(`${endpoint}/rpc/get_admin_content_overview_v1`, () =>
      HttpResponse.json({code:'42501',message:'Administrator required'}, {status:403})));
    await expect(getOverview()).rejects.toThrow();
  });
});


describe('editorial object type facets', () => {
  it('uses exact aggregate counts without transferring object rows', async () => {
    let calls = 0;
    server.use(http.post(`${endpoint}/rpc/get_editorial_object_type_facets_v1`, ({ request }) => {
      calls++;
      expect(request.headers.get('Content-Profile')).toBe('facodi');
      return HttpResponse.json([{ value: 'video', item_count: 6001 }, { value: 'module', item_count: 800 }]);
    }));
    expect(await getObjectTypeFacets()).toEqual([{ value: 'video', count: 6001 }, { value: 'module', count: 800 }]);
    expect(calls).toBe(1);
  });
  it('does not fall back on denied access', async () => {
    server.use(http.post(`${endpoint}/rpc/get_editorial_object_type_facets_v1`, () =>
      HttpResponse.json({ code: '42501', message: 'Editor required' }, { status: 403 })));
    await expect(getObjectTypeFacets()).rejects.toThrow();
  });
});
