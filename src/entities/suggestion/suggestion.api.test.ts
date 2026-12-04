import { describe, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from '@/shared/test/mswServer';
import { getEnv } from '@/shared/config/env';
import { fetchPublicMetadata } from '@/entities/suggestion/metadata';
import { recognizeUrl } from '@/entities/suggestion/recognition';
import { listSuggestionUnits, parseAnalysis, parseScreening, reviewSuggestion, submitSuggestion } from '@/entities/suggestion/suggestion.api';
import type { Json } from '@/integrations/supabase/types';

const endpoint = `${getEnv().VITE_SUPABASE_URL}/rest/v1`;
const input = {
  url: 'https://youtu.be/dQw4w9WgXcQ', title: 'Aula', author: '', license: '', thumbnailUrl: null,
  objectType: 'video' as const, language: '', tags: [], courseId: '', unitId: '', note: '',
};

describe('FACODI resource suggestions API', () => {
  it('includes public units beyond the old 1000-row cap and propagates continuation failures', async () => {
    const offsets: number[] = [];
    server.use(http.get(`${endpoint}/curricular_units`, ({ request }) => {
      const params = new URL(request.url).searchParams;
      expect(params.get('published')).toBe('eq.true');
      expect(params.get('courses.published')).toBe('eq.true');
      expect(params.get('courses.status')).toBe('eq.active');
      expect(params.get('order')).toBe('title.asc,id.asc');
      const from = Number(params.get('offset'));
      offsets.push(from);
      return HttpResponse.json(Array.from({ length: from < 1000 ? 500 : 1 }, (_, i) => ({
        id: `u${from + i}`, title: 'Unit', courses: { id: 'c1' },
      })));
    }));
    const result = await listSuggestionUnits(new AbortController().signal, 'u1000');
    expect(result).toHaveLength(1001);
    expect(result[1000]).toMatchObject({ id: 'u1000', course: { id: 'c1' } });
    expect(offsets).toEqual([0, 500, 1000]);
    server.use(http.get(`${endpoint}/curricular_units`, ({ request }) =>
      Number(new URL(request.url).searchParams.get('offset')) === 0
        ? HttpResponse.json(Array.from({ length: 500 }, (_, i) => ({ id: `u${i}`, courses: { id: 'c1' } })))
        : HttpResponse.json({ message: 'Continuation unavailable' }, { status: 403 })));
    await expect(listSuggestionUnits(new AbortController().signal)).rejects.toThrow('Continuation unavailable');
  });
  it('sends the declarations and leaves screening to the database', async () => {
    let body: Record<string, unknown> = {};
    server.use(http.post(`${endpoint}/resource_suggestions`, async ({ request }) => {
      expect(request.headers.get('Content-Profile')).toBe('facodi');
      body = await request.json() as Record<string, unknown>;
      return HttpResponse.json({ id: 's1', status: 'pending' }, { status: 201 });
    }));
    await submitSuggestion(input);
    expect(body).toMatchObject({ canonical_url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', license_declared: true, attribution_declared: true, curricular_unit_id: null, course_id: null });
    await submitSuggestion({ ...input, courseId: 'c1' });
    expect(body).toMatchObject({ course_id: 'c1', curricular_unit_id: null });
    expect(body).not.toHaveProperty('status');
    expect(body).not.toHaveProperty('screening');
  });

  it.each([['23505', 'already_suggested'], ['54000', 'daily_limit']])('maps database error %s', async (code, key) => {
    server.use(http.post(`${endpoint}/resource_suggestions`, () => HttpResponse.json({ code, message: 'db' }, { status: 409 })));
    await expect(submitSuggestion(input)).rejects.toThrow(key);
  });

  it('reviews through the editorial RPC', async () => {
    server.use(http.post(`${endpoint}/rpc/review_resource_suggestion`, async ({ request }) => {
      expect(await request.json()).toEqual({ p_suggestion_id: 's1', p_decision: 'approved' });
      return HttpResponse.json('lo-1');
    }));
    expect(await reviewSuggestion('s1', 'approved', '  ')).toBe('lo-1');
  });

  it('sends the unit chosen by the editor', async () => {
    server.use(http.post(`${endpoint}/rpc/review_resource_suggestion`, async ({ request }) => {
      expect(await request.json()).toEqual({ p_suggestion_id: 's1', p_decision: 'approved', p_curricular_unit_id: 'u2' });
      return HttpResponse.json('lo-1');
    }));
    await reviewSuggestion('s1', 'approved', '', 'u2');
  });

  it('reads the advisory analysis defensively', () => {
    const job = (status: string, extra: Record<string, unknown> = {}) => [{ status, error_code: null, result_payload: {}, ...extra }];
    expect(parseAnalysis(undefined)).toBeNull();
    expect(parseAnalysis(job('cancelled'))).toBeNull();
    expect(parseAnalysis(job('retrying'))).toMatchObject({ state: 'pending' });
    expect(parseAnalysis(job('queued', { error_code: 'budget_exhausted' }))).toMatchObject({ state: 'waiting' });
    expect(parseAnalysis(job('failed'))).toMatchObject({ state: 'failed' });
    expect(parseAnalysis(job('succeeded', { result_payload: { matching: { topics: ['Cálculo', 3], matches: [
      { unit_id: 'u1', title: 'Análise Matemática II', slug: 'am2', course_slug: 'lei', course_code: 'LEI', code: '19', fit: 'strong', reason: 'Derivadas parciais.' },
      { unit_id: 'u2', title: 'Sem curso', slug: 'x', fit: 'strong', reason: 'Incompleto' },
    ] } } }))).toEqual({ state: 'done', topics: ['Cálculo'], published: null, reviewReason: null, evidence: null, confirmed: null, matches: [{
      unitId: 'u1', title: 'Análise Matemática II', unitSlug: 'am2', courseSlug: 'lei', courseCode: 'LEI', code: '19', fit: 'strong', reason: 'Derivadas parciais.', quote: null,
    }] });
  });

  it('reads the automatic decision', () => {
    const done = (decision: Json) => parseAnalysis([{ status: 'succeeded', error_code: null, result_payload: { matching: {}, decision } }]);
    expect(done({ outcome: 'published', object_slug: 'vetores-1a2b3c4d' })).toMatchObject({ published: { objectSlug: 'vetores-1a2b3c4d' }, reviewReason: null });
    expect(done({ outcome: 'review', reason: 'no_course' })).toMatchObject({ published: null, reviewReason: 'no_course' });
    expect(done({ outcome: 'published' })).toMatchObject({ published: null });
    const confirmed = (agreed: unknown, level: unknown) => parseAnalysis([{ status: 'succeeded', error_code: null,
      result_payload: { matching: {}, evidence: { level }, confirmation: { agreed_unit_ids: agreed }, decision: {} } as Json }]);
    expect(confirmed(['u1'], 'content_video')).toMatchObject({ confirmed: true, evidence: 'content_video' });
    expect(confirmed([], 'transcript')).toMatchObject({ confirmed: false, evidence: null });
  });

  it('reads screening defensively', () => {
    expect(parseScreening({ provider_recognized: true, license: 'open', unit_selected: true, recommendation: 'fast_track', duplicate: null }))
      .toMatchObject({ providerRecognized: true, license: 'open', recommendation: 'fast_track', duplicate: null });
    expect(parseScreening({ license: 'odd', recommendation: 'auto_publish', duplicate: { slug: 1 } }))
      .toMatchObject({ license: 'unknown', recommendation: 'review', duplicate: null });
  });
});

describe('public metadata', () => {
  it('reads GitHub repositories without credentials and keeps only trusted avatars', async () => {
    server.use(http.get('https://api.github.com/repos/numpy/numpy', ({ request }) => {
      expect(request.credentials).toBe('omit');
      return HttpResponse.json({
        name: 'numpy', description: 'Arrays', topics: ['python'], license: { spdx_id: 'BSD-3-Clause' },
        owner: { login: 'numpy', avatar_url: 'https://avatars.githubusercontent.com/u/288276?v=4' },
      });
    }));
    expect(await fetchPublicMetadata(recognizeUrl('https://github.com/numpy/numpy')!)).toMatchObject({
      title: 'numpy', author: 'numpy', license: 'BSD-3-Clause', tags: ['python'], objectType: 'external_resource',
      thumbnail: 'https://avatars.githubusercontent.com/u/288276?v=4',
    });
  });

  it('uses YouTube oEmbed and the video thumbnail', async () => {
    server.use(http.get('https://www.youtube.com/oembed', () => HttpResponse.json({ title: 'Aula 1', author_name: 'Canal' })));
    expect(await fetchPublicMetadata(recognizeUrl('https://youtu.be/dQw4w9WgXcQ')!)).toMatchObject({
      title: 'Aula 1', author: 'Canal', objectType: 'video', thumbnail: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
    });
  });

  it('returns null for sources without a public API', async () => {
    expect(await fetchPublicMetadata(recognizeUrl('https://example.org/notes')!)).toBeNull();
  });
});
