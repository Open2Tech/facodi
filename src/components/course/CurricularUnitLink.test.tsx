import { describe, expect, it } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { server } from '@/shared/test/mswServer';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { getEnv } from '@/shared/config/env';
import { CurricularUnitLink } from './CurricularUnitLink';

describe('CurricularUnitLink', () => {
  it('does not prefetch on mount or hover; focus warms only the selected classroom', async () => {
    const requests: string[] = [];
    server.use(http.get(`${getEnv().VITE_SUPABASE_URL}/rest/v1/courses`, ({ request }) => {
      const params = new URL(request.url).searchParams;
      requests.push(params.get('selected.slug') ?? '');
      return HttpResponse.json({ id: 'c1', slug: 'math', outline: [], selected: [] });
    }));
    renderWithProviders(<>
      <CurricularUnitLink courseSlug="math" unitSlug="a">A</CurricularUnitLink>
      <CurricularUnitLink courseSlug="math" unitSlug="b">B</CurricularUnitLink>
    </>);
    const a = screen.getByRole('link', { name: 'A' });
    expect(a).toHaveAttribute('href', '/courses/math/units/a');
    fireEvent.mouseEnter(a);
    expect(requests).toEqual([]);
    fireEvent.focus(a);
    await waitFor(() => expect(requests).toEqual(['eq.a']));
    fireEvent.focus(a);
    expect(requests).toEqual(['eq.a']);
  });

  it.each(['pointer', 'keyboard'])('starts the selected unit sequences on %s activation, not on focus', async method => {
    const calls: unknown[] = [];
    server.use(
      http.get(`${getEnv().VITE_SUPABASE_URL}/rest/v1/courses`, () => HttpResponse.json({
        id: 'c1', slug: 'math', outline: [{ id: 'u1', slug: 'a' }], selected: [{ id: 'u1', slug: 'a' }],
      })),
      http.post(`${getEnv().VITE_SUPABASE_URL}/rest/v1/rpc/list_public_editorial_sequences_v2`, async ({ request }) => {
        calls.push(await request.json());
        return HttpResponse.json([]);
      }),
    );
    renderWithProviders(<CurricularUnitLink courseSlug="math" unitSlug="a">A</CurricularUnitLink>);
    const link = screen.getByRole('link', { name: 'A' });
    fireEvent.focus(link);
    expect(calls).toEqual([]);
    if (method === 'pointer') fireEvent.pointerDown(link, { button: 0 });
    else fireEvent.keyDown(link, { key: 'Enter' });
    await waitFor(() => expect(calls).toEqual([{ p_unit_id: 'u1' }]));
  });

  it('does not request units or sequences merely by focusing a catalogue link', async () => {
    const calls: string[] = [];
    server.use(
      http.get(`${getEnv().VITE_SUPABASE_URL}/rest/v1/courses`, () => {
        calls.push('unit');
        return HttpResponse.json({ id: 'c1', slug: 'math', outline: [{ id: 'u1', slug: 'a' }], selected: [{ id: 'u1', slug: 'a' }] });
      }),
      http.post(`${getEnv().VITE_SUPABASE_URL}/rest/v1/rpc/list_public_editorial_sequences_v2`, () => {
        calls.push('sequences');
        return HttpResponse.json([]);
      }),
    );
    renderWithProviders(<CurricularUnitLink courseSlug="math" unitSlug="a" prefetchOnFocus={false}>A</CurricularUnitLink>);
    const link = screen.getByRole('link', { name: 'A' });
    fireEvent.focus(link);
    expect(calls).toEqual([]);
    fireEvent.keyDown(link, { key: 'Enter' });
    await waitFor(() => expect(calls.sort()).toEqual(['sequences', 'unit']));
  });
});
