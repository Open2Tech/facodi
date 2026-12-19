import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import i18n from '@/i18n/config';
import { SchoolPathways } from './SchoolPathways';
import type { SchoolStarterRecommendation, SchoolStarterGroup } from '@/entities/sequence/sequence';
beforeEach(async () => { await i18n.changeLanguage('pt'); });
describe('SchoolPathways public starter access', () => {
  const recommendation = (
    slug: string,
    title: string,
    groupKey: SchoolStarterGroup,
    position: number,
    country: 'PT' | 'BR' = 'PT',
    schoolYear: number | null = null,
    itemCount = 8,
  ): SchoolStarterRecommendation => ({
    id: slug, slug, title, description: '', language: 'pt', itemCount,
    unitCodes: [], cover: null, groupKey, position, country, schoolYear,
  });
  const math = recommendation('facodi-math-funcoes-graficos', 'Funções, domínio e gráficos', 'math', 1, 'PT', 10);
  it('links to existing public sequences while courses remain in preparation', () => {
    renderWithProviders(<SchoolPathways courses={[]} catalogueReady recommendations={[math]} />);
    expect(screen.getAllByText('Em preparação')).toHaveLength(2);
    expect(screen.getByRole('heading', { name: 'Começa a estudar' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: math.title })).toHaveAttribute('href', '/sequences/' + math.slug);
    expect(screen.queryByRole('link', { name: 'Explorar Portugal' })).not.toBeInTheDocument();
  });
  it('omits recommendations without public sequence items', () => {
    renderWithProviders(<SchoolPathways courses={[]} catalogueReady recommendations={[{ ...math, itemCount: 0 }]} />);
    expect(screen.queryByRole('heading', { name: 'Começa a estudar' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
  it('keeps the home preview compact', () => {
    renderWithProviders(<SchoolPathways compact courses={[]} catalogueReady recommendations={[math]} />);
    expect(screen.queryByRole('link', { name: math.title })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Conhecer a FACODI Escola' })).toHaveAttribute('href', '/courses#facodi-escola');
  });
  it('loads year suggestions from the matching country and preserves preparation status', () => {
    const brazil = recommendation('facodi-playlist-ifes-mesalva-funcoes-progressao', 'Funções e progressões', 'math', 2, 'BR', 1);
    renderWithProviders(<SchoolPathways courses={[]} catalogueReady recommendations={[math, brazil]} />);
    expect(screen.getByRole('link', { name: '10.º ano — Funções, domínio e gráficos' })).toHaveAttribute('href', '/sequences/' + math.slug);
    expect(screen.getByRole('link', { name: '1.º ano — Funções e progressões' })).toHaveAttribute('href', '/sequences/' + brazil.slug);
    expect(screen.getAllByText('Em preparação')).toHaveLength(2);
  });
  it('switches study areas without leaving an empty grid beside the open list', () => {
    const science = recommendation('facodi-science-fisica-dinamica-newton', 'Dinâmica de Newton', 'science', 2);
    renderWithProviders(<SchoolPathways courses={[]} catalogueReady recommendations={[math, science]} />);
    expect(screen.getByRole('button', { name: 'Matemática (1)' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Ciências (1)' }));
    expect(screen.getByRole('button', { name: 'Ciências (1)' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('link', { name: science.title })).toHaveAttribute('href', '/sequences/' + science.slug);
    expect(screen.queryByRole('link', { name: math.title })).not.toBeInTheDocument();
  });
  it('deduplicates the same public sequence shared by both school courses', () => {
    const brazil = { ...math, country: 'BR' as const, schoolYear: null };
    renderWithProviders(<SchoolPathways courses={[]} catalogueReady recommendations={[math, brazil]} />);
    const areaList = screen.getByRole('list', { name: 'Matemática' });
    expect(within(areaList).getAllByRole('link', { name: math.title })).toHaveLength(1);
  });
});
