import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BarbarizadorLink } from '@/components/barbarizador/BarbarizadorLink';
import i18n from '@/i18n/config';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import Barbarizador from './Barbarizador';

vi.mock('@/features/barbarizador/useBarbarizadores', () => ({
  useBarbarizadores: () => ({
    enabled: true,
    query: { isSuccess: true, data: [{ id: 'existing', goal: 'Existing plan', archived_at: null }] },
    create: {},
    update: {},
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
  beforeEach(() => i18n.changeLanguage('en'));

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

  it('opens the saved plan when arriving from the personal area', () => {
    renderWithProviders(<Barbarizador />, { route: '/my/barbarizadores' });
    expect(screen.getByText('Saved roadmap')).toBeVisible();
    expect(screen.queryByRole('form', { name: 'New plan' })).toBeNull();
  });
});
