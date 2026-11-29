import { describe, expect, it } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { server } from '@/shared/test/mswServer';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { getEnv } from '@/shared/config/env';
import { SequenceLink } from './SequenceLink';

describe('SequenceLink', () => {
  it('warms only the intended sequence without prefetching on mount or hover', async () => {
    const requests: string[] = [];
    server.use(http.post(`${getEnv().VITE_SUPABASE_URL}/rest/v1/rpc/get_public_editorial_playlist_v2`, async ({ request }) => {
      const body = await request.json() as { p_slug: string };
      requests.push(body.p_slug);
      return HttpResponse.json([]);
    }));
    renderWithProviders(<>
      <SequenceLink sequenceSlug="a" to="/sequences/a?course=math&unit=calc&v=lesson">A</SequenceLink>
      <SequenceLink sequenceSlug="b" to="/sequences/b">B</SequenceLink>
    </>);
    const a = screen.getByRole('link', { name: 'A' });
    const b = screen.getByRole('link', { name: 'B' });
    expect(a).toHaveAttribute('href', '/sequences/a?course=math&unit=calc&v=lesson');
    fireEvent.mouseEnter(a);
    expect(requests).toEqual([]);
    fireEvent.focus(a);
    await waitFor(() => expect(requests).toEqual(['a']));
    fireEvent.focus(a);
    fireEvent.pointerDown(a, { button: 0 });
    expect(requests).toEqual(['a']);
    fireEvent.focus(b);
    await waitFor(() => expect(requests).toEqual(['a', 'b']));
  });
});
