import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { CultureWithdrawalForm } from './CultureWithdrawalForm';
import { cultureWithdrawalPayload, cultureWithdrawalSnapshot } from '@/entities/culture/cultureWithdrawal';

const stamp = '2026-01-01T00:00:00.123456Z';
const snapshot = { objectId: 'obj', objectUpdatedAt: stamp, videoUpdatedAt: stamp, sourceUpdatedAt: stamp };
const reason = 'Synthetic withdrawal reason for test.';
const row = { id: 'obj', updated_at: stamp, published: true, status: 'active', source_id: 'TEST_ONLY01',
  source_url: 'https://www.youtube.com/watch?v=TEST_ONLY01',
  metadata: { culture: { version: 1, batch: 'culture-pilot-v1' }, culture_release_contract: 'reviewed_video_v1', publication_scope: 'original_youtube_reference' },
  youtube_videos: [{ id: 'video', youtube_video_id: 'TEST_ONLY01', canonical_url: 'https://www.youtube.com/watch?v=TEST_ONLY01', status: 'published', updated_at: stamp }],
  external_sources: [{ updated_at: stamp, metadata: { origin: 'tube-o2', culture_batch: 'culture-pilot-v1', youtube_id: 'TEST_ONLY01',
    culture_release_receipt_v1: { id: 'receipt', decision: 'publish_original_reference', object_id: 'obj', video_id: 'video', youtube_id: 'TEST_ONLY01' } } }],
};
describe('cultural withdrawal', () => {
  it('only admits an exact, previously reviewed published reference', () => {
    expect(cultureWithdrawalSnapshot(row, 'editor')).toEqual(snapshot);
    expect(cultureWithdrawalSnapshot(row, null)).toBeNull();
    expect(cultureWithdrawalSnapshot({ ...row, published: false }, 'editor')).toBeNull();
    expect(cultureWithdrawalSnapshot({ ...row, external_sources: [] }, 'editor')).toBeNull();
    expect(cultureWithdrawalSnapshot({ ...row, external_sources: [...row.external_sources, ...row.external_sources] }, 'editor')).toBeNull();
    expect(cultureWithdrawalSnapshot({ ...row, youtube_videos: [{ ...row.youtube_videos[0], id: 'other' }] }, 'editor')).toBeNull();
  });
  it('requires explicit confirmation and a substantive reason', () => {
    expect(cultureWithdrawalPayload(snapshot, reason, false)).toBeNull();
    expect(cultureWithdrawalPayload(snapshot, 'short', true)).toBeNull();
    expect(cultureWithdrawalPayload(snapshot, 'x'.repeat(2001), true)).toBeNull();
    expect(cultureWithdrawalPayload(snapshot, '  '+reason+'  ', true)?.p_reason).toBe(reason);
  });
  it.each([false, true])('submits once and locks the form (reject=%s)', async fail => {
    const withdraw = vi.fn(async () => { if (fail) throw new Error('conflict'); });
    renderWithProviders(<CultureWithdrawalForm snapshot={snapshot} title="Synthetic film" onWithdraw={withdraw} onCancel={vi.fn()} />);
    const form = screen.getByRole('form');
    const submit = screen.getAllByRole('button').find(button => button.getAttribute('type') === 'submit')!;
    expect(submit).toBeDisabled();
    expect(screen.getByRole('checkbox')).not.toBeChecked();
    fireEvent.change(screen.getByRole('textbox'), { target: { value: reason } });
    expect(submit).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox'));
    expect(submit).toBeEnabled();
    fireEvent.submit(form); fireEvent.submit(form);
    await waitFor(() => expect(withdraw).toHaveBeenCalledTimes(1));
    expect(withdraw).toHaveBeenCalledWith(cultureWithdrawalPayload(snapshot, reason, true));
    await waitFor(() => expect(screen.getByRole(fail ? 'alert' : 'status')).toBeVisible());
    expect(submit).toBeDisabled();
  });
});
