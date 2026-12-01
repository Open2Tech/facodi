import { beforeEach, describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import i18n from '@/i18n/config';
import { SchoolPathways } from './SchoolPathways';
beforeEach(async () => { await i18n.changeLanguage('pt'); });
describe('SchoolPathways public starter access', () => {
  const math = { slug: 'facodi-math-funcoes-graficos', title: 'Funções, domínio e gráficos', itemCount: 8 };
  it('links to existing public sequences while courses remain in preparation', () => {
    renderWithProviders(<SchoolPathways courses={[]} catalogueReady sequences={[math]} />);
    expect(screen.getAllByText('Em preparação')).toHaveLength(2);
    expect(screen.getByRole('heading', { name: 'Começa a estudar' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: math.title })).toHaveAttribute('href', '/sequences/' + math.slug);
    expect(screen.queryByRole('link', { name: 'Explorar Portugal' })).not.toBeInTheDocument();
  });
  it('omits empty and unselected sequences and never links to school drafts', () => {
    renderWithProviders(<SchoolPathways courses={[]} catalogueReady sequences={[{ ...math, itemCount: 0 }, { slug: 'draft-school-module', title: 'Rascunho', itemCount: 3 }]} />);
    expect(screen.queryByRole('heading', { name: 'Começa a estudar' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
  it('keeps the home preview compact', () => {
    renderWithProviders(<SchoolPathways compact courses={[]} catalogueReady sequences={[math]} />);
    expect(screen.queryByRole('link', { name: math.title })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Conhecer a FACODI Escola' })).toHaveAttribute('href', '/courses#facodi-escola');
  });
});
