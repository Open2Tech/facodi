import type { PropsWithChildren } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider, useQueries } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from '@/shared/test/mswServer';
import { getEnv } from '@/shared/config/env';
import { courseKeys } from '@/entities/course/course.keys';
import { libraryKeys } from '@/entities/library/library.keys';
import { contributionKeys } from '@/entities/contribution/contribution.keys';
import { suggestionKeys } from '@/entities/suggestion/suggestion.keys';
import { notesKeys } from '@/entities/notes/notes.keys';
import { useReviewPlaylist } from '@/features/contributions/queries/useContributions';
import { useReviewSuggestion } from '@/features/suggestions/queries/useSuggestions';

vi.mock('@/features/auth/useAuth', () => ({
  useAuth: () => ({ user: { id: 'editor-a' }, role: 'editor' }),
}));

const endpoint = `${getEnv().VITE_SUPABASE_URL}/rest/v1/rpc`;
const id = '00000000-0000-0000-0000-000000000001';

describe.each(['playlist', 'suggestion'] as const)('%s review cache', kind => {
  const useReview = kind === 'playlist' ? useReviewPlaylist : useReviewSuggestion;
  const rpc = kind === 'playlist' ? 'review_playlist' : 'review_resource_suggestion';

  function setup() {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity }, mutations: { retry: false } } });
    const reviewKeys = kind === 'playlist'
      ? [contributionKeys.pendingPlaylists('editor-a'), contributionKeys.myPlaylists('editor-a'), contributionKeys.playlistItems('editor-a', id)]
      : [suggestionKeys.queue('editor-a'), suggestionKeys.mine('editor-a'), suggestionKeys.autoPublished('editor-a')];
    const unrelatedKeys = [
      libraryKeys.search({ search: '', language: '', page: 1 }),
      courseKeys.curricularProgress('editor-a', 'course-a'),
      notesKeys.mine('editor-a'),
      courseKeys.editor('editor-a', 'learning_objects', { search: '', language: '', page: 1 }),
    ];
    const queries = [...reviewKeys, ...unrelatedKeys].map(queryKey => ({
      queryKey, initialData: 'cached', queryFn: vi.fn(async () => 'refreshed'),
    }));
    function Wrapper({ children }: PropsWithChildren) {
      return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    }
    const hook = renderHook(() => ({ queries: useQueries({ queries }), review: useReview() }), { wrapper: Wrapper });
    return { ...hook, queries, client };
  }

  it.each(['rejected', 'approved'] as const)('refreshes affected data after %s without losing approval effects', async decision => {
    server.use(
      http.post(`${endpoint}/${rpc}`, async ({ request }) => {
        expect(await request.json()).toMatchObject({ p_decision: decision });
        return HttpResponse.json(id);
      }),
      http.post(`${getEnv().VITE_SUPABASE_URL}/functions/v1/facodi-email-notifications`, () => HttpResponse.json({})),
    );
    const { result, queries, client, unmount } = setup();
    await act(async () => { await result.current.review.mutateAsync({ id, decision, note: '' }); });
    await waitFor(() => expect(result.current.queries.every(query => !query.isFetching)).toBe(true));
    for (const query of queries.slice(0, 3)) {
      expect(query.queryFn).toHaveBeenCalledTimes(1);
      expect(client.getQueryData(query.queryKey)).toBe('refreshed');
    }
    for (const query of queries.slice(3)) {
      expect(query.queryFn).toHaveBeenCalledTimes(decision === 'approved' ? 1 : 0);
      expect(client.getQueryData(query.queryKey)).toBe(decision === 'approved' ? 'refreshed' : 'cached');
    }
    unmount();
    client.clear();
  });

  it('surfaces a failed review without refreshing successful-looking data', async () => {
    server.use(http.post(`${endpoint}/${rpc}`, () =>
      HttpResponse.json({ code: '42501', message: 'Review denied' }, { status: 403 })));
    const { result, queries, client, unmount } = setup();
    await act(async () => {
      await expect(result.current.review.mutateAsync({ id, decision: 'rejected', note: '' })).rejects.toThrow();
    });
    await waitFor(() => expect(result.current.review.isError).toBe(true));
    for (const query of queries) {
      expect(query.queryFn).not.toHaveBeenCalled();
      expect(client.getQueryData(query.queryKey)).toBe('cached');
    }
    unmount();
    client.clear();
  });
});
