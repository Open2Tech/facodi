import type { PropsWithChildren } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { getEnv } from '@/shared/config/env';
import { suggestionKeys } from '@/entities/suggestion/suggestion.keys';
import { useSubmitSuggestion } from '@/features/suggestions/queries/useSuggestions';
import { server } from '@/shared/test/mswServer';

vi.mock('@/features/auth/useAuth', () => ({
  useAuth: () => ({ user: { id: 'learner-a' }, role: 'user' }),
}));

const endpoint = `${getEnv().VITE_SUPABASE_URL}/rest/v1`;
const input = {
  url: 'https://youtu.be/dQw4w9WgXcQ', title: 'Aula', author: '', license: '', thumbnailUrl: null,
  objectType: 'video' as const, language: '', tags: [], courseId: '', unitId: '', note: '',
};

describe('resource suggestion submission', () => {
  it('shows success before refreshing the suggestion history finishes', async () => {
    server.use(http.post(`${endpoint}/resource_suggestions`, () => HttpResponse.json({ id: 's1' }, { status: 201 })));
    const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
    let finishInvalidation!: () => void;
    const invalidation = new Promise<void>(resolve => { finishInvalidation = resolve; });
    const invalidate = vi.spyOn(client, 'invalidateQueries').mockReturnValue(invalidation);
    function Wrapper({ children }: PropsWithChildren) {
      return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    }

    const { result, unmount } = renderHook(() => useSubmitSuggestion(), { wrapper: Wrapper });
    const onSuccess = vi.fn();
    act(() => result.current.mutate(input, { onSuccess }));
    try {
      await waitFor(() => expect(onSuccess).toHaveBeenCalled());
      expect(invalidate).toHaveBeenCalledWith({ queryKey: suggestionKeys.all('learner-a') });
    } finally {
      finishInvalidation();
      unmount();
      client.clear();
    }
  });
});
