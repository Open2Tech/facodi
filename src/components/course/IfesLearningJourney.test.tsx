import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '@/i18n/config';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { IfesLearningJourney } from './IfesLearningJourney';

const mocks = vi.hoisted(() => ({ read: vi.fn() }));
vi.mock('@/entities/course/publicLearning.api', async importOriginal => ({
  ...await importOriginal<typeof import('@/entities/course/publicLearning.api')>(),
  publicLearningRows: mocks.read,
}));
vi.mock('@/components/course/IfesStudyProgressPanel', () => ({ IfesStudyProgressPanel: () => null }));

const year = (school_year: number, unit_count: number) => ({
  school_year, unit_count, year_title: 'Public year ' + school_year,
  units: [], interdisciplinary_projects: [],
});

beforeEach(async () => {
  mocks.read.mockReset();
  await i18n.changeLanguage('pt');
});

describe('annual learning journey', () => {
  it('keeps the annual journey available when the independent playlist read fails', async () => {
    mocks.read.mockImplementation((name: string) => name === 'get_public_course_year_journey_v1'
      ? Promise.resolve([year(2, 1)]) : Promise.reject(new Error('Playlist unavailable')));
    renderWithProviders(<IfesLearningJourney courseSlug="new-course" courseCode="NEW" />);
    expect(await screen.findByRole('heading', { name: 'Public year 2' })).toBeVisible();
    expect(await screen.findByText('Não foi possível carregar as playlists.')).toBeVisible();
    expect(mocks.read).toHaveBeenCalledWith('get_public_course_year_journey_v1',
      { p_course_code: 'NEW' }, expect.anything(), expect.any(AbortSignal));
    expect(mocks.read).toHaveBeenCalledWith('list_public_course_creator_playlists_v1',
      { p_course_code: 'NEW' }, expect.anything(), expect.any(AbortSignal));
  });

  it('only presents years supplied by the catalogue, starting with the first available', async () => {
    mocks.read.mockImplementation((name: string) => Promise.resolve(
      name === 'get_public_course_year_journey_v1' ? [year(4, 5), year(2, 1)] : [],
    ));
    renderWithProviders(<IfesLearningJourney courseSlug="new-course" courseCode="NEW" />);
    const second = await screen.findByRole('button', { name: '2.º ano' });
    expect(second).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('button', { name: '1.º ano' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '3.º ano' })).not.toBeInTheDocument();
    expect(screen.getByText('1 disciplina')).toBeVisible();
    await userEvent.setup().click(screen.getByRole('button', { name: '4.º ano' }));
    expect(screen.getByText('5 disciplinas')).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Public year 4' })).toBeVisible();
  });

  it.each([
    ['pt', 'Aprende por ano e por disciplina', 'Ainda não existem percursos anuais disponíveis.'],
    ['en', 'Learn by year and subject', 'No annual pathways are available yet.'],
    ['es', 'Aprende por año y asignatura', 'Aún no hay itinerarios anuales disponibles.'],
    ['fr', 'Apprends par année et par matière', 'Aucun parcours annuel n’est encore disponible.'],
  ])('shows a real empty state and localized copy in %s', async (language, heading, empty) => {
    await i18n.changeLanguage(language);
    mocks.read.mockResolvedValue([]);
    renderWithProviders(<IfesLearningJourney courseSlug="new-course" courseCode="NEW" />);
    expect(screen.getByRole('region', { name: heading })).toBeVisible();
    expect(await screen.findByText(empty)).toBeVisible();
    expect(screen.queryByRole('group')).not.toBeInTheDocument();
  });
});
