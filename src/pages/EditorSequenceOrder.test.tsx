import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { sequenceKeys } from '@/entities/sequence/sequence.keys';
import i18n from '@/i18n/config';
import { getEnv } from '@/shared/config/env';
import { server } from '@/shared/test/mswServer';
import EditorSequenceOrder from './EditorSequenceOrder';

const base = `${getEnv().VITE_SUPABASE_URL}/rest/v1/rpc`;

describe('editor sequence order', () => {
  it('invalidates cached public sequence cards after publishing a new order', async () => {
    await i18n.changeLanguage('en');
    let order = ['video-1', 'video-2'];
    const lessons = [
      { videoId: 'video-1', title: 'First lesson', youtubeId: 'abcdefghijk', position: 1 },
      { videoId: 'video-2', title: 'Second lesson', youtubeId: 'abcdefghijl', position: 2 },
    ];
    server.use(
      http.post(`${base}/list_public_editorial_sequences_v1`, () => HttpResponse.json([{
        playlist_id: 'p1', playlist_slug: 'sequence', playlist_title: 'Sequence',
        playlist_description: '', language: 'en', item_count: 2, unit_codes: [], cover_youtube_id: 'abcdefghijk',
      }])),
      http.post(`${base}/get_editorial_sequence_order_v1`, () => HttpResponse.json({
        id: 'p1', slug: 'sequence', title: 'Sequence', revision: 1,
        items: order.map((id, index) => ({ ...lessons.find(item => item.videoId === id), position: index + 1 })),
      })),
      http.post(`${base}/reorder_editorial_sequence_v1`, async ({ request }) => {
        const body = await request.json() as { p_new_order: string[] };
        order = body.p_new_order;
        return HttpResponse.json({});
      }),
    );
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const directoryCards = [...sequenceKeys.directory, 'summaries', ['p1']] as const;
    const unitCards = sequenceKeys.forUnitPath('course', 'unit');
    client.setQueryData(directoryCards, [{ cover: 'old-cover' }]);
    client.setQueryData(unitCards, [{ cover: 'old-cover' }]);
    const user = userEvent.setup();
    render(
      <I18nextProvider i18n={i18n}>
        <QueryClientProvider client={client}>
          <MemoryRouter initialEntries={['/editor/sequence-order?slug=sequence']}>
            <EditorSequenceOrder />
          </MemoryRouter>
        </QueryClientProvider>
      </I18nextProvider>,
    );

    await user.click(await screen.findByRole('button', { name: 'Move Second lesson up' }));
    await user.click(screen.getByRole('button', { name: 'Save order' }));
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Confirm' }));
    await waitFor(() => expect(client.getQueryState(directoryCards)?.isInvalidated).toBe(true));
    expect(client.getQueryState(unitCards)?.isInvalidated).toBe(true);
    expect(order).toEqual(['video-2', 'video-1']);
  });
});
