import { beforeEach, describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import i18n from '@/i18n/config';
import { SchoolPathways } from './SchoolPathways';

type Course = Parameters<typeof SchoolPathways>[0]['courses'][number];
const course = (overrides: Partial<Course> = {}): Course => ({
  slug: 'ensino-secundario-portugal', school: 'FACODI Escola', metadata: { country: 'PT' },
  published: true, status: 'active', unit_count: 1, ...overrides,
});
beforeEach(async () => { await i18n.changeLanguage('pt'); });

describe('SchoolPathways', () => {
  it('announces the initiative without linking to editorial drafts', () => {
    renderWithProviders(<SchoolPathways courses={[course({ published: false, status: 'draft' })]} catalogueReady />);
    expect(screen.getAllByText('Em preparação')).toHaveLength(2);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
  it('opens only published courses with active units and matching country metadata', () => {
    renderWithProviders(<SchoolPathways catalogueReady courses={[
      course(),
      course({ slug: 'unrelated', school: 'Another school', metadata: { country: 'BR' } }),
      course({ slug: 'empty-br', metadata: { country: 'BR' }, unit_count: 0 }),
    ]} />);
    expect(screen.getByRole('link', { name: 'Explorar Portugal' })).toHaveAttribute('href', '/courses/ensino-secundario-portugal');
    expect(screen.queryByRole('link', { name: 'Explorar Brasil' })).not.toBeInTheDocument();
  });
  it('does not imply an unavailable catalogue has been verified', () => {
    renderWithProviders(<SchoolPathways courses={[course()]} catalogueReady={false} />);
    expect(screen.getAllByText('Disponibilidade por confirmar')).toHaveLength(2);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
  it('offers the school catalogue anchor from the home preview', () => {
    renderWithProviders(<SchoolPathways compact courses={[]} catalogueReady />);
    expect(screen.getByRole('link', { name: 'Conhecer a FACODI Escola' })).toHaveAttribute('href', '/courses#facodi-escola');
  });
});
