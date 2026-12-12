import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { server } from '@/shared/test/mswServer';
import { getEnv } from '@/shared/config/env';
import { localDate } from '@/entities/barbarizador/barbarizador';
import { BarbarizadorForm } from './BarbarizadorForm';

const base = getEnv().VITE_SUPABASE_URL + '/rest/v1';
const course = { id: 'a0a00000-0000-4000-8000-000000000001', slug: 'lesti', title: 'LESTI', institution: 'UAlg' };
const unit = { id: 'a0a00000-0000-4000-8000-000000000002', slug: 'calculus', title: 'Calculus II' };
const playlist = { playlist_id: 'a0a00000-0000-4000-8000-000000000003', playlist_slug: 'integrals', playlist_title: 'Integrals', playlist_description: '', language: 'pt', item_count: 7, unit_codes: [], cover_youtube_id: null };

describe('Barbarizador creation', () => {
  it('prefills the UC from the entrypoint and uses only its published sequence choices', async () => {
    server.use(
      http.post(base + '/rpc/list_public_course_catalog_v1', () => HttpResponse.json([{ course, unit_count: 1 }])),
      http.get(base + '/courses', ({ request }) => {
        const fields = new URL(request.url).searchParams.get('select') ?? '';
        return HttpResponse.json(fields.includes('outline:') ? { ...course, outline: [unit], selected: [{ ...unit, learning_objects: null }] } : { ...course, resource: null });
      }),
      http.get(base + '/curricular_units', () => HttpResponse.json([{ ...unit, learning_objects: null }])),
      http.post(base + '/rpc/list_public_editorial_sequences_v2', async ({ request }) => {
        expect(await request.json()).toEqual({ p_unit_id: unit.id });
        return HttpResponse.json([playlist]);
      }),
    );
    const create = vi.fn();
    renderWithProviders(<BarbarizadorForm initialCourse="lesti" initialUnit="calculus" onCreate={create} pending={false} />);
    const selected = await screen.findByRole('checkbox', { name: 'Integrals' });
    expect(selected).toBeChecked();
    expect(screen.getByLabelText('Course')).toHaveValue('lesti');
    expect(screen.getByLabelText('Curricular unit')).toHaveValue('calculus');
    await userEvent.type(screen.getByLabelText('What is your goal?'), 'Pass the exam');
    fireEvent.change(screen.getByLabelText('Goal date'), { target: { value: localDate() } });
    await userEvent.click(screen.getByRole('button', { name: 'Generate roadmap' }));
    await waitFor(() => expect(create).toHaveBeenCalledWith({ goal: 'Pass the exam', start_date: localDate(), target_date: localDate(), unit_id: unit.id, sequence_ids: [playlist.playlist_id] }));
  });
});
