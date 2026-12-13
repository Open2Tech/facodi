import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { useMyCompletedSequenceSummaries } from '@/features/milestones/useMyCompletedSequenceSummaries';
import { getEnv } from '@/shared/config/env';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { server } from '@/shared/test/mswServer';

vi.mock('@/features/auth/useAuth', () => ({ useAuth: () => ({ user: { id: 'user-a' } }) }));

const base = `${getEnv().VITE_SUPABASE_URL}/rest/v1`;

function CompletionSummaries() {
  const query = useMyCompletedSequenceSummaries();
  if (query.isError) return <p>Failed</p>;
  if (query.isPending) return <p>Loading</p>;
  return <p>{query.completions?.length}:{query.sequences?.map(sequence => sequence.id).join(',')}</p>;
}

describe('completed sequence summaries', () => {
  it('loads metadata only for unique completed IDs and tolerates sequences no longer public', async () => {
    let catalogueRequests = 0;
    server.use(
      http.get(`${base}/editorial_playlist_progress`, ({ request }) => {
        const params = new URL(request.url).searchParams;
        expect(params.get('user_id')).toBe('eq.user-a');
        expect(params.get('completed_at')).toBe('not.is.null');
        return HttpResponse.json([
          { playlist_id: 'p1', video_id: 'v1', completed_at: '2026-12-01T10:00:00Z' },
          { playlist_id: 'p1', video_id: 'v2', completed_at: '2026-12-02T10:00:00Z' },
          { playlist_id: 'p2', video_id: 'v3', completed_at: '2026-12-03T10:00:00Z' },
        ]);
      }),
      http.post(`${base}/rpc/get_public_editorial_sequence_summaries_v1`, async ({ request }) => {
        expect(await request.json()).toEqual({ p_ids: ['p1', 'p2'] });
        return HttpResponse.json([{
          playlist_id: 'p1', playlist_slug: 'one', playlist_title: 'One', playlist_description: null,
          language: 'pt', item_count: 2, unit_codes: ['U1'], cover_youtube_id: null,
        }]);
      }),
      http.post(`${base}/rpc/list_public_editorial_sequences_v1`, () => {
        catalogueRequests++;
        return HttpResponse.json([]);
      }),
    );
    renderWithProviders(<CompletionSummaries />);
    expect(await screen.findByText('3:p1')).toBeVisible();
    expect(catalogueRequests).toBe(0);
  });

  it('skips the summary request when there are no completions', async () => {
    let summaryRequests = 0;
    server.use(
      http.get(`${base}/editorial_playlist_progress`, () => HttpResponse.json([])),
      http.post(`${base}/rpc/get_public_editorial_sequence_summaries_v1`, () => {
        summaryRequests++;
        return HttpResponse.json([]);
      }),
    );
    renderWithProviders(<CompletionSummaries />);
    expect(await screen.findByText('0:')).toBeVisible();
    expect(summaryRequests).toBe(0);
  });
});
