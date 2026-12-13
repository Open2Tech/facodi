import userEvent from '@testing-library/user-event';
import { Link } from 'react-router-dom';
import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BarbarizadorLink } from '@/components/barbarizador/BarbarizadorLink';
import i18n from '@/i18n/config';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import Barbarizador from './Barbarizador';

const savedPlans = vi.hoisted(() => ({ status: 'success', retry: vi.fn() }));

vi.mock('@/features/barbarizador/useBarbarizadores', () => ({
  useBarbarizadores: () => ({
    enabled: true,
    query: {
      isSuccess: savedPlans.status === 'success',
      isPending: savedPlans.status === 'pending',
      isError: savedPlans.status === 'error',
      data: savedPlans.status === 'success' ? [{ id: 'existing', goal: 'Existing plan', archived_at: null }] : undefined,
      error: new Error('Saved plans unavailable'),
      refetch: savedPlans.retry,
    },
    create: { reset: vi.fn() },
    update: { reset: vi.fn() },
  }),
}));
vi.mock('@/components/barbarizador/BarbarizadorForm', () => ({
  BarbarizadorForm: ({ initialCourse, initialUnit }: { initialCourse: string; initialUnit: string }) =>
    <form aria-label="New plan"><output>{initialCourse}/{initialUnit}</output></form>,
}));
vi.mock('@/components/barbarizador/BarbarizadorRoadmap', () => ({
  BarbarizadorRoadmap: () => <div>Saved roadmap</div>,
}));

describe('Barbarizador course entry point', () => {
  beforeEach(async () => {
    savedPlans.status = 'success';
    savedPlans.retry.mockReset();
    await i18n.changeLanguage('en');
  });

  it('links from the course or the curricular unit to the same planner', () => {
    renderWithProviders(<>
      <BarbarizadorLink course="gestao" />
      <BarbarizadorLink course="gestao" unit="14181191" />
    </>);
    expect(screen.getByRole('link', { name: i18n.t('barbarizador.create') })).toHaveAttribute('href', '/my/barbarizadores?course=gestao');
    expect(screen.getByRole('link', { name: i18n.t('barbarizador.unitAction') })).toHaveAttribute('href', '/my/barbarizadores?course=gestao&unit=14181191');
  });

  it('opens creation with the course selected even when a plan already exists', () => {
    renderWithProviders(<Barbarizador />, { route: '/my/barbarizadores?course=gestao' });
    expect(screen.getByRole('form', { name: 'New plan' })).toHaveTextContent('gestao/');
    expect(screen.getByRole('button', { name: 'Existing plan' })).toBeVisible();
    expect(screen.queryByText('Saved roadmap')).toBeNull();
  });

  it('allows creation while saved plans are loading or unavailable', async () => {
    savedPlans.status = 'pending';
    const loading = renderWithProviders(<Barbarizador />, { route: '/my/barbarizadores?course=gestao' });
    expect(screen.getByRole('form', { name: 'New plan' })).toHaveTextContent('gestao/');
    expect(screen.queryByText(i18n.t('barbarizador.empty'))).toBeNull();
    loading.unmount();

    savedPlans.status = 'error';
    renderWithProviders(<Barbarizador />, { route: '/my/barbarizadores?course=gestao' });
    expect(screen.getByRole('form', { name: 'New plan' })).toBeVisible();
    expect(screen.getByText('Saved plans unavailable')).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: i18n.t('common.retry') }));
    expect(savedPlans.retry).toHaveBeenCalledOnce();
  });

  it('updates course and unit when following another planner link on the same route', async () => {
    renderWithProviders(<>
      <Link to="/my/barbarizadores?course=usp-turismo&unit=usp-turismo-crp0466">Tourism plan</Link>
      <Barbarizador />
    </>, { route: '/my/barbarizadores?course=gestao' });
    await userEvent.click(screen.getByRole('link', { name: 'Tourism plan' }));
    expect(screen.getByRole('form', { name: 'New plan' })).toHaveTextContent('usp-turismo/usp-turismo-crp0466');
  });

  it('opens the saved plan when arriving from the personal area', () => {
    renderWithProviders(<Barbarizador />, { route: '/my/barbarizadores' });
    expect(screen.getByText('Saved roadmap')).toBeVisible();
    expect(screen.queryByRole('form', { name: 'New plan' })).toBeNull();
  });
});
