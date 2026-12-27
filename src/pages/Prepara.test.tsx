import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import Prepara from '@/pages/Prepara';
import i18n from '@/i18n/config';

vi.mock('@/features/courses/queries/useCourses', () => ({
  usePublicCourses: () => ({ data: [
    { slug: 'ensino-medio-brasil', title: 'Ensino Médio — Brasil' },
    { slug: 'ensino-secundario-portugal', title: 'Ensino Secundário — Portugal' },
  ] }),
}));

vi.mock('@/features/sequences/useSequences', () => ({
  useSchoolStarterRecommendations: () => ({
    data: [
      { id: 'br-1', slug: 'br-matematica', title: 'Matemática para o ENEM', country: 'BR', itemCount: 6 },
      { id: 'pt-1', slug: 'pt-matematica', title: 'Matemática A — 12.º ano', country: 'PT', itemCount: 4 },
    ],
    isPending: false,
    isError: false,
  }),
}));

vi.mock('@/features/preparation/usePreparationGoal', () => ({
  usePreparationGoal: () => ({
    signedIn: true,
    data: null,
    isPending: false,
    isError: false,
    save: { mutate: vi.fn(), isPending: false, isError: false, isSuccess: false },
  }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  void i18n.changeLanguage('pt');
});

describe('FACODI Prepara', () => {
  it('opens the ENEM journey and switches to official vestibular sources', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Prepara />, { route: '/prepara' });

    expect(screen.getByRole('heading', { name: 'Preparação para entrar, mudar de rumo e servir' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Definir o meu objetivo' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Objetivo' })).toHaveValue('enem');
    expect(screen.getByRole('link', { name: 'Provas e gabaritos' })).toHaveAttribute('target', '_blank');
    expect(screen.getByRole('link', { name: /Matemática para o ENEM/ })).toHaveAttribute('href', '/sequences/br-matematica');

    await user.click(screen.getByRole('button', { name: 'Vestibulares' }));
    expect(screen.getByRole('heading', { name: 'Vestibulares brasileiros' })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Consultar fonte oficial' })).toHaveLength(6);

    await user.click(screen.getByRole('button', { name: 'Concursos públicos' }));
    expect(screen.getByRole('heading', { name: 'Concursos públicos' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Área administrativa/ })).toHaveAttribute('href', '/resources?area=administrative');
  });
});
