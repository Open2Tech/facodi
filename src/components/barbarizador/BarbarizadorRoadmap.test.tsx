import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { BarbarizadorRoadmap } from './BarbarizadorRoadmap';
import type { Barbarizador } from '@/entities/barbarizador/barbarizador.api';

const plan: Barbarizador = {
  id: 'plan-id', unit_id: null, goal: 'Pass Calculus II',
  start_date: '2026-12-12', target_date: '2026-12-20', sequence_ids: [],
  completed_steps: ['diagnose'], archived_at: null, updated_at: '2026-12-12T00:00:00Z', unit: null,
};

describe('Barbarizador roadmap', () => {
  it('shows personal progress and still allows study after the unit is withdrawn', async () => {
    const onChange = vi.fn();
    renderWithProviders(<BarbarizadorRoadmap plan={plan} pending={false} onChange={onChange} />);
    expect(screen.getByRole('heading', { name: plan.goal })).toBeVisible();
    expect(screen.getByRole('progressbar')).toHaveAttribute('value', '1');
    expect(screen.getByText('This unit is no longer available in the catalogue. Your roadmap is still saved.')).toBeVisible();
    await userEvent.click(screen.getByRole('checkbox', { name: 'Practise and address difficulties' }));
    expect(onChange).toHaveBeenCalledWith({ completed_steps: ['diagnose', 'practice'] });
    await userEvent.click(screen.getByRole('button', { name: 'Archive roadmap' }));
    expect(onChange).toHaveBeenCalledWith({ archived_at: expect.any(String) });
  });
  it('keeps archived progress read-only and lets the owner restore it', async () => {
    const onChange = vi.fn();
    renderWithProviders(<BarbarizadorRoadmap plan={{ ...plan, archived_at: '2026-12-12T00:00:00Z' }} pending={false} onChange={onChange} />);
    expect(screen.getByRole('checkbox', { name: 'Assess what you already know' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Restore roadmap' }));
    expect(onChange).toHaveBeenCalledWith({ archived_at: null });
  });
});
