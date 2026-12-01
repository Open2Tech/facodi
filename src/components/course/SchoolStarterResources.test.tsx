import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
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
  it('links only available year suggestions and retains the actual course preparation status', () => {
    renderWithProviders(<SchoolPathways courses={[]} catalogueReady sequences={[math]} />);
    expect(screen.getByRole('link', { name: '10.º ano — Funções, domínio e gráficos' })).toHaveAttribute('href', '/sequences/' + math.slug);
    expect(screen.queryByRole('link', { name: /^11.º ano/ })).not.toBeInTheDocument();
    expect(screen.getAllByText('Em preparação')).toHaveLength(2);
  });
  it('switches study areas without leaving an empty grid beside the open list', () => {
    const science = { slug: 'facodi-science-fisica-dinamica-newton', title: 'Dinâmica de Newton', itemCount: 4 };
    renderWithProviders(<SchoolPathways courses={[]} catalogueReady sequences={[math, science]} />);
    expect(screen.getByRole('button', { name: 'Matemática (1)' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Ciências (1)' }));
    expect(screen.getByRole('button', { name: 'Ciências (1)' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('link', { name: science.title })).toHaveAttribute('href', '/sequences/' + science.slug);
    expect(screen.queryByRole('link', { name: math.title })).not.toBeInTheDocument();
  });
});
