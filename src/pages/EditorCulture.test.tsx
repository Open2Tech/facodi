import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import i18n from '@/i18n/config';
import EditorCulture from './EditorCulture';

const mocks = vi.hoisted(() => ({
  list: vi.fn(), release: vi.fn(), withdraw: vi.fn(), auth: { user: { id: 'editor-a', is_anonymous: false }, role: 'editor' },
}));
vi.mock('@/features/auth/useAuth', () => ({ useAuth: () => mocks.auth }));
vi.mock('@/entities/culture/culture.api', () => ({
  listCultureReview: mocks.list, releaseReviewedCulturalVideo: mocks.release, withdrawReviewedCulturalVideo: mocks.withdraw,
}));

const timestamp = '2026-01-01T00:00:00.123456Z';
const row = {
  id: '10000000-0000-4000-8000-000000000001', title: 'Synthetic eligible film', created_by: null,
  updated_at: timestamp, published: false, status: 'draft', source_id: 'TEST_ONLY01',
  source_url: 'https://www.youtube.com/watch?v=TEST_ONLY01',
  metadata: { culture: { version: 1, batch: 'culture-pilot-v1', theme: 'cinema' } },
  youtube_videos: [{ youtube_video_id: 'TEST_ONLY01', canonical_url: 'https://www.youtube.com/watch?v=TEST_ONLY01',
    status: 'pending', updated_at: timestamp, channel_title: 'Synthetic producer',
    metadata: { metadata_verified_from_youtube_oembed: true, source_evidence: { method: 'youtube_oembed', status: 200, title: 'Synthetic work', author: 'Synthetic producer' } } }],
  external_sources: [{ updated_at: timestamp, metadata: { origin: 'tube-o2', culture_batch: 'culture-pilot-v1', youtube_id: 'TEST_ONLY01',
    provider_observation: { method: 'youtube_oembed', outcome: 'metadata_found', http_status: 200, observed_title: 'Synthetic work', observed_author: 'Synthetic producer' },
    rights_observation: { scope: 'publisher_project_license', license: 'TEST ONLY', attribution: 'Synthetic producer', source_url: 'https://example.invalid/licence' } } }],
};
const label = (key: string) => i18n.t(key);
function fill() {
  const form = screen.getByRole('form');
  for (const checkbox of within(form).getAllByRole('checkbox')) fireEvent.click(checkbox);
  fireEvent.change(within(form).getByRole('textbox'), { target: { value: 'Synthetic independent editorial decision.' } });
  return form;
}

beforeEach(async () => {
  vi.resetAllMocks();
  mocks.auth.user.is_anonymous = false;
  mocks.auth.role = 'editor';
  await i18n.changeLanguage('pt');
  mocks.list.mockResolvedValue({ items: [row], total: 1 });
});

describe('EditorCulture route', () => {
  it('only opens eligible reviews, sends exact snapshots and refreshes the queue on receipt', async () => {
    const blocked = { ...row, id: 'blocked', title: 'Synthetic blocked film', external_sources: [] };
    mocks.list.mockResolvedValueOnce({ items: [row, blocked], total: 2 });
    mocks.release.mockResolvedValue('synthetic-receipt');
    renderWithProviders(<EditorCulture />, { route: '/editor/culture' });
    const button = await screen.findByRole('button', { name: label('culture.decision.title') });
    expect(screen.getAllByRole('button', { name: label('culture.decision.title') })).toHaveLength(1);
    expect(mocks.release).not.toHaveBeenCalled();
    fireEvent.click(button);
    fireEvent.submit(fill());
    await waitFor(() => expect(mocks.release).toHaveBeenCalledTimes(1));
    expect(mocks.release).toHaveBeenCalledWith(expect.objectContaining({
      p_object: row.id, p_expected_object_updated_at: timestamp,
      p_expected_video_updated_at: timestamp, p_expected_source_updated_at: timestamp,
      p_note: 'Synthetic independent editorial decision.',
    }));
    await waitFor(() => expect(mocks.list.mock.calls.length).toBeGreaterThan(1));
    await waitFor(() => expect(screen.queryByRole('form')).not.toBeInTheDocument());
    expect(screen.getByText(label('culture.decision.completed') + ' ' + row.title)).toBeVisible();
    expect(screen.queryByRole('button', { name: label('culture.decision.title') })).not.toBeInTheDocument();
  });

  it('does not retry a rejected mutation and refreshes the reviewed evidence', async () => {
    mocks.release.mockRejectedValue(new Error('stale'));
    renderWithProviders(<EditorCulture />, { route: '/editor/culture' });
    fireEvent.click(await screen.findByRole('button', { name: label('culture.decision.title') }));
    const form = fill();
    fireEvent.submit(form);
    await screen.findByRole('alert');
    fireEvent.submit(form);
    expect(mocks.release).toHaveBeenCalledTimes(1);
    expect(mocks.list.mock.calls.length).toBeGreaterThan(1);
  });

  it('does not fetch private evidence for anonymous Auth sessions', () => {
    mocks.auth.user.is_anonymous = true;
    renderWithProviders(<EditorCulture />, { route: '/editor/culture' });
    expect(mocks.list).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: label('culture.decision.title') })).not.toBeInTheDocument();
  });
});

it('withdraws only a previously reviewed reference and reloads the queue', async () => {
  const published = { ...row, published: true, status: 'active',
    metadata: { ...row.metadata, publication_scope: 'original_youtube_reference', culture_release_contract: 'reviewed_video_v1' },
    youtube_videos: [{ ...row.youtube_videos[0], id: 'video', status: 'published' }],
    external_sources: [{ ...row.external_sources[0], metadata: { ...row.external_sources[0].metadata,
      culture_release_receipt_v1: { id: 'release', decision: 'publish_original_reference', object_id: row.id, video_id: 'video', youtube_id: row.source_id } } }],
  };
  mocks.list.mockResolvedValue({ items: [published], total: 1 });
  mocks.withdraw.mockResolvedValue('synthetic-withdrawal-receipt');
  renderWithProviders(<EditorCulture />, { route: '/editor/culture' });
  fireEvent.click(await screen.findByRole('button', { name: label('culture.withdrawal.title') }));
  const form = screen.getByRole('form');
  fireEvent.change(within(form).getByRole('textbox'), { target: { value: 'Synthetic withdrawal decision for test.' } });
  fireEvent.click(within(form).getByRole('checkbox'));
  fireEvent.submit(form);
  await waitFor(() => expect(mocks.withdraw).toHaveBeenCalledTimes(1));
  expect(mocks.withdraw).toHaveBeenCalledWith({
    p_object: row.id, p_expected_object_updated_at: timestamp, p_expected_video_updated_at: timestamp,
    p_expected_source_updated_at: timestamp, p_reason: 'Synthetic withdrawal decision for test.', p_confirm: true,
  });
  await waitFor(() => expect(screen.getByText(label('culture.withdrawal.completed') + ' ' + row.title)).toBeVisible());
  expect(mocks.list.mock.calls.length).toBeGreaterThan(1);
  expect(mocks.release).not.toHaveBeenCalled();
});
