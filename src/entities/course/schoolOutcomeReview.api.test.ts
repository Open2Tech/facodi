import { afterEach, describe, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import type { Session } from '@supabase/supabase-js';
import { server } from '@/shared/test/mswServer';
import { getEnv } from '@/shared/config/env';
import { supabase } from '@/shared/api/supabase/supabaseClient';
import { getSchoolOutcomeReviewContext, getSchoolOutcomeReviewChecks, setSchoolOutcomeReviewCheck } from './schoolOutcomeReview.api';
import { parseSchoolOutcomeReviewContext } from './schoolOutcomeReview';

const endpoint = `${getEnv().VITE_SUPABASE_URL}/rest/v1`;
const id = '79f34f55-04f9-422d-ac8b-cceeb6cba6df';
const owner = '7cdd8000-7cab-4a01-8b5c-000000000011';
const version = 'a'.repeat(64);
const raw = { outcome_id: id, content_fingerprint: version, criteria: ['A','B','C'],
  guidance: 'Practice', worked_check: 'Check', reference_title: 'Source',
  reference_url: 'https://example.org/practice', reference_object_id: id, reference_relation_id: owner };
const context = parseSchoolOutcomeReviewContext(raw, id)!;
const row = { user_id: owner, outcome_id: id, content_fingerprint: version, criterion_index: 1 };

function session() {
  const value: Session = { access_token: 'fixture-token', refresh_token: 'fixture-refresh', token_type: 'bearer', expires_in: 3600,
    user: { id: owner, aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01', is_anonymous: false } };
  const result = { data: { session: value }, error: null };
  return { result, getSession: vi.spyOn(supabase.auth, 'getSession').mockResolvedValue(result) };
}
afterEach(() => vi.restoreAllMocks());
describe('school outcome review data API', () => {
  it('reads the atomic rendered context and rejects permission errors', async () => {
    server.use(http.post(`${endpoint}/rpc/school_outcome_review_context_v1`, async ({ request }) => {
      expect(request.headers.get('Content-Profile')).toBe('facodi');
      expect(await request.json()).toEqual({ p_outcome_id: id });
      return HttpResponse.json(raw);
    }));
    expect(await getSchoolOutcomeReviewContext(id)).toEqual(context);
    server.use(http.post(`${endpoint}/rpc/school_outcome_review_context_v1`, () => HttpResponse.json({ message: 'Denied', code: '42501' }, { status: 403 })));
    await expect(getSchoolOutcomeReviewContext(id)).rejects.toThrow('Denied');
  });
  it('filters confirmed reads by owner, exact outcome and version', async () => {
    server.use(http.get(`${endpoint}/school_outcome_review_checks`, ({ request }) => {
      const q = new URL(request.url).searchParams;
      expect(q.get('user_id')).toBe('eq.' + owner);
      expect(q.get('outcome_id')).toBe('eq.' + id);
      expect(q.get('content_fingerprint')).toBe('eq.' + version);
      return HttpResponse.json([row]);
    }));
    expect(await getSchoolOutcomeReviewChecks(owner, context)).toEqual([1]);
  });
  it('writes only allowed fields, ignores duplicate inserts, confirms deletion with readback', async () => {
    session();
    let checked = false;
    server.use(
      http.post(`${endpoint}/school_outcome_review_checks`, async ({ request }) => {
        expect(request.headers.get('Prefer')).toContain('resolution=ignore-duplicates');
        expect(await request.json()).toEqual({ outcome_id: id, content_fingerprint: version, criterion_index: 1 });
        checked = true;
        return new HttpResponse(null, { status: 201 });
      }),
      http.delete(`${endpoint}/school_outcome_review_checks`, ({ request }) => {
        const q = new URL(request.url).searchParams;
        expect(q.get('user_id')).toBe('eq.' + owner);
        expect(q.get('outcome_id')).toBe('eq.' + id);
        expect(q.get('content_fingerprint')).toBe('eq.' + version);
        expect(q.get('criterion_index')).toBe('eq.1');
        checked = false;
        return new HttpResponse(null, { status: 204 });
      }),
      http.get(`${endpoint}/school_outcome_review_checks`, () => HttpResponse.json(checked ? [row] : [])),
    );
    expect(await setSchoolOutcomeReviewCheck(owner, context, 1, true)).toEqual([1]);
    expect(await setSchoolOutcomeReviewCheck(owner, context, 1, false)).toEqual([]);
  });
  it('rejects a switched session or unconfirmed write', async () => {
    session();
    await expect(setSchoolOutcomeReviewCheck(id, context, 1, true)).rejects.toThrow('session changed');
    server.use(http.post(`${endpoint}/school_outcome_review_checks`, () => new HttpResponse(null, { status: 201 })),
      http.get(`${endpoint}/school_outcome_review_checks`, () => HttpResponse.json([])));
    await expect(setSchoolOutcomeReviewCheck(owner, context, 1, true)).rejects.toThrow('readback did not match');
  });

  it('binds the write and readback to the verified session even when the SDK switches accounts before fetch', async () => {
    const { result, getSession } = session();
    getSession.mockResolvedValueOnce(result).mockResolvedValue({
      data: { session: { ...result.data.session, access_token: 'other-token', user: { ...result.data.session.user, id } } },
      error: null,
    });
    server.use(
      http.post(`${endpoint}/school_outcome_review_checks`, ({ request }) => {
        expect(request.headers.get('Authorization')).toBe('Bearer fixture-token');
        return new HttpResponse(null, { status: 201 });
      }),
      http.get(`${endpoint}/school_outcome_review_checks`, ({ request }) => {
        expect(request.headers.get('Authorization')).toBe('Bearer fixture-token');
        return HttpResponse.json([row]);
      }),
    );
    await expect(setSchoolOutcomeReviewCheck(owner, context, 1, true)).resolves.toEqual([1]);
  });
});
