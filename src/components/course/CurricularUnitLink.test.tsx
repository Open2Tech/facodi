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
});
