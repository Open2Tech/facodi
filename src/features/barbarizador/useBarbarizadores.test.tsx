import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { getEnv } from '@/shared/config/env';
import { server } from '@/shared/test/mswServer';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { useBarbarizadores } from './useBarbarizadores';

vi.mock('@/features/auth/useAuth', () => ({ useAuth: () => ({ user: { id: 'user-a' } }) }));

const endpoint = `${getEnv().VITE_SUPABASE_URL}/rest/v1/barbarizadores`;
const input = { goal: 'Pass the exam', unit_id: 'a0a00000-0000-4000-8000-000000000001', start_date: '2026-12-13', target_date: '2026-12-20', sequence_ids: [] };
const saved = { ...input, id: 'plan-a', completed_steps: [], archived_at: null, updated_at: '2026-12-13T10:00:00Z', unit: null };

function Workspace() {
  const { query, create, update } = useBarbarizadores();
  const plan = query.data?.[0];
  return <>
    {query.isError && <p>History unavailable</p>}
    <button disabled={create.isPending} onClick={() => create.mutate(input)}>Create</button>
    {plan && <><p>{plan.goal}</p><p>{plan.completed_steps.length} completed</p>
      <button disabled={update.isPending} onClick={() => update.mutate({ plan, changes: { completed_steps: ['diagnose'] } })}>Complete</button>
    </>}
  </>;
}

describe('Barbarizador confirmed writes', () => {
  it('keeps the created plan and confirmed progress usable when history reads fail', async () => {
    let writes = 0;
    server.use(
      http.get(endpoint, () => HttpResponse.json({ message: 'Unavailable' }, { status: 400 })),
      http.post(endpoint, async ({ request }) => {
        expect(await request.json()).toEqual(input);
        expect(new URL(request.url).searchParams.get('select')).toContain('updated_at');
        writes++;
        return HttpResponse.json(saved);
      }),
      http.patch(endpoint, async ({ request }) => {
        const params = new URL(request.url).searchParams;
        expect(params.get('owner_id')).toBe('eq.user-a');
        expect(params.get('updated_at')).toBe(`eq.${saved.updated_at}`);
        expect(await request.json()).toEqual({ completed_steps: ['diagnose'] });
        writes++;
        return HttpResponse.json({ ...saved, completed_steps: ['diagnose'], updated_at: '2026-12-13T10:01:00Z' });
      }),
    );
    renderWithProviders(<Workspace />);
    expect(await screen.findByText('History unavailable')).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Create' }));
    expect(await screen.findByText('Pass the exam')).toBeVisible();
    expect(await screen.findByText('History unavailable')).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Complete' }));
    expect(await screen.findByText('1 completed')).toBeVisible();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Complete' })).toBeEnabled());
    expect(writes).toBe(2);
  });
});
