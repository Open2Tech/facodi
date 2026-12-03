import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { NoteComposer } from './NoteComposer';

describe('NoteComposer submission', () => {
  it('ignores repeated keyboard and form submissions while a save is pending', async () => {
    let finish!: (saved: boolean) => void;
    const onSubmit = vi.fn().mockImplementationOnce(() => new Promise<boolean>(resolve => { finish = resolve; })).mockResolvedValue(false);
    renderWithProviders(<NoteComposer timed={false} playerTime={null} onSubmit={onSubmit} />);
    const [title, , body] = screen.getAllByRole('textbox');
    fireEvent.change(title, { target: { value: 'Study note' } });
    const form = title.closest('form')!;
    fireEvent.submit(form);
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    fireEvent.keyDown(body, { key: 'Enter', ctrlKey: true });
    fireEvent.submit(form);
    expect(onSubmit).toHaveBeenCalledTimes(1);
    await act(async () => finish(false));
    await waitFor(() => expect(form).toHaveAttribute('aria-busy', 'false'));
    expect(title).toHaveValue('Study note');
    fireEvent.submit(form);
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(2));
  });
});
