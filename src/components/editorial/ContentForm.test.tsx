import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { ContentForm } from './ContentForm';

vi.mock('@/features/auth/useAuth', () => ({ useAuth: () => ({ user: { id: 'editor' } }) }));
vi.mock('@/features/courses/queries/useCourses', () => ({ useContentOptions: () => ({ data: [] }) }));

describe('ContentForm submission', () => {
  it('prevents concurrent saves and keeps the editor fields locked while saving', async () => {
    let finish!: () => void;
    const pending = new Promise<void>(resolve => { finish = resolve; });
    const onSave = vi.fn(() => pending);
    const onCancel = vi.fn();
    const view = renderWithProviders(<ContentForm kind="learning_objects" saving={false} onSave={onSave} onCancel={onCancel} />);
    const form = view.container.querySelector('form')!;
    const title = form.querySelector<HTMLInputElement>('input[name="title"]')!;
    fireEvent.change(title, { target: { value: 'Example content' } });
    fireEvent.change(form.querySelector('input[name="slug"]')!, { target: { value: 'example-content' } });
    fireEvent.change(form.querySelector('input[name="object_type"]')!, { target: { value: 'document' } });
    fireEvent.submit(form);
    fireEvent.submit(form);
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(form).toHaveAttribute('aria-busy', 'true');
    expect(title).toHaveAttribute('readonly');
    expect(screen.getByRole('button', { name: /cancel/i })).toBeDisabled();
    finish();
    await waitFor(() => expect(form).toHaveAttribute('aria-busy', 'false'));
    expect(title).not.toHaveAttribute('readonly');
    expect(onCancel).not.toHaveBeenCalled();
  });
});
