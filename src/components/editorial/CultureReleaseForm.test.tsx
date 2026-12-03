import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { CultureReleaseForm } from './CultureReleaseForm';

const snapshot = {
  objectId: '10000000-0000-4000-8000-000000000001',
  objectUpdatedAt: '2026-01-01T00:00:00.123456Z',
  videoUpdatedAt: '2026-01-01T00:00:00.234567Z',
  sourceUpdatedAt: '2026-01-01T00:00:00.345678Z',
};

function setup(onRelease = vi.fn(async () => {})) {
  return renderWithProviders(<CultureReleaseForm title="Synthetic work" snapshot={snapshot}
    onRelease={onRelease} onCancel={vi.fn()} />);
}
function complete() {
  const form = screen.getByRole('form');
  const buttons = screen.getAllByRole('button');
  const submit = buttons.find(button => button.getAttribute('type') === 'submit')!;
  expect(screen.getAllByRole('checkbox')).toHaveLength(6);
  expect(submit).toBeDisabled();
  for (const checkbox of screen.getAllByRole('checkbox')) {
    expect(checkbox).not.toBeChecked();
    fireEvent.click(checkbox);
  }
  expect(submit).toBeDisabled();
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Synthetic independent editorial decision.' } });
  expect(submit).toBeEnabled();
  return { form, submit };
}

describe('CultureReleaseForm', () => {
  it('requires all decisions, sends one snapshot, and prevents duplicate submission', async () => {
    const release = vi.fn(async () => {});
    setup(release);
    const { form, submit } = complete();
    fireEvent.submit(form);
    fireEvent.submit(form);
    await waitFor(() => expect(release).toHaveBeenCalledTimes(1));
    expect(release).toHaveBeenCalledWith(expect.objectContaining({
      p_object: snapshot.objectId, p_expected_source_updated_at: snapshot.sourceUpdatedAt,
      p_note: 'Synthetic independent editorial decision.',
    }));
    await waitFor(() => expect(submit).toBeDisabled());
    fireEvent.submit(form);
    expect(release).toHaveBeenCalledTimes(1);
  });

  it('locks a rejected submission until authoritative evidence is reloaded', async () => {
    const release = vi.fn(async () => { throw new Error('conflict'); });
    setup(release);
    const { form, submit } = complete();
    fireEvent.submit(form);
    await waitFor(() => expect(screen.getByRole('alert')).toBeVisible());
    expect(submit).toBeDisabled();
  });
});
