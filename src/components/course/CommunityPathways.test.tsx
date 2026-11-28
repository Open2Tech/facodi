import { beforeEach, describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import i18n from '@/i18n/config';
import { CommunityPathways } from './CommunityPathways';

const metadata = {
  presentation: { kind: 'community_course', layout: 'lesson_reader' },
  edition_slugs: { pt: 'contabilidade', en: 'accounting' },
};
const editions = [
  { id: 'en', slug: 'accounting', title: 'Accounting', language: 'en', description: 'Learn accounting', tags: [], metadata },
  { id: 'pt', slug: 'contabilidade', title: 'Contabilidade', language: 'pt', description: 'Aprende contabilidade', tags: [], metadata },
];

beforeEach(async () => { await i18n.changeLanguage('pt'); });

describe('CommunityPathways', () => {
  it('groups explicit translations and prefers the interface language', () => {
    renderWithProviders(<CommunityPathways editions={editions} />);
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(1);
    expect(screen.getByRole('heading', { name: 'Contabilidade' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Começar caminho: Contabilidade' })).toHaveAttribute('href', '/resources/contabilidade');
    expect(screen.getByRole('link', { name: /EN — Accounting/ })).toHaveAttribute('href', '/resources/accounting');
    expect(screen.getByText('Aprende contabilidade')).toBeInTheDocument();
  });

  it('does not link to editions missing from the published results', () => {
    renderWithProviders(<CommunityPathways editions={[editions[0]]} />);
    expect(screen.getByRole('heading', { name: 'Accounting' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /PT — Contabilidade/ })).not.toBeInTheDocument();
  });

  it('keeps unrelated courses distinct', () => {
    renderWithProviders(<CommunityPathways editions={editions.concat({
      id: 'quality', slug: 'quality', title: 'Quality', language: 'en', description: '', tags: [],
      metadata: { presentation: { kind: 'community_course', layout: 'lesson_reader' }, edition_slugs: { en: 'quality', pt: 'qualidade' } },
    })} />);
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(2);
  });

  it('does not show an empty section', () => {
    renderWithProviders(<CommunityPathways editions={[]} />);
    expect(screen.queryByRole('region', { name: 'Caminhos da Comunidade' })).not.toBeInTheDocument();
  });
});
