import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import i18n from '@/i18n/config';
import { getEnv } from '@/shared/config/env';
import { server } from '@/shared/test/mswServer';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import EditorCommunity from './EditorCommunity';

const table = `${getEnv().VITE_SUPABASE_URL}/rest/v1/community_participation_requests`;
const request = {
  id: '11111111-1111-4111-8111-111111111111', submitted_by: 'learner', interest: 'developer',
  motivation: 'I want to help with accessibility testing.', portfolio_url: null,
  consent_to_contact: true, created_at: '2026-12-01T10:00:00Z',
};

describe('editor community moderation', () => {
  it('refreshes the pending queue after a confirmed decision', async () => {
    await i18n.changeLanguage('en');
    let pending = [request];
    let patched: unknown;
    server.use(
      http.get(table, () => HttpResponse.json(pending)),
      http.patch(table, async ({ request: req }) => {
        patched = await req.json();
        pending = [];
        return HttpResponse.json([{ id: request.id }]);
      }),
    );
    const user = userEvent.setup();
    renderWithProviders(<EditorCommunity />);

    expect(await screen.findByText(request.motivation)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: i18n.t('communityJoin.accept') }));
    await user.click(screen.getByRole('button', { name: i18n.t('common.confirm') }));

    await waitFor(() => expect(patched).toMatchObject({ review_status: 'accepted' }));
    expect(await screen.findByText(i18n.t('communityJoin.reviewEmpty'))).toBeInTheDocument();
  });

  it('keeps the decision open and explains when the request was already reviewed', async () => {
    await i18n.changeLanguage('en');
    server.use(
      http.get(table, () => HttpResponse.json([request])),
      http.patch(table, () => HttpResponse.json([])),
    );
    const user = userEvent.setup();
    renderWithProviders(<EditorCommunity />);

    await user.click(await screen.findByRole('button', { name: i18n.t('communityJoin.reject') }));
    await user.click(screen.getByRole('button', { name: i18n.t('common.confirm') }));

    expect(await screen.findByRole('alert')).toHaveTextContent(i18n.t('communityJoin.reviewNotApplied'));
    expect(screen.getByText(i18n.t('communityJoin.confirmReview'))).toBeInTheDocument();
  });
});
