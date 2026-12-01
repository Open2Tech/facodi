import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { useEffect, useState } from 'react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import i18n from '@/i18n/config';
import { CommunityPathways } from './CommunityPathways';

const overview = vi.hoisted(() => ({ data: undefined as Map<string, { total: number; completed: number; started: number; nextLesson: number | null; updatedAt: string }> | undefined }));
vi.mock('@/features/courses/queries/useCommunityProgressOverview', () => ({
  useCommunityProgressOverview: () => overview,
}));

const metadata = {
  presentation: { kind: 'community_course', layout: 'lesson_reader' },
  edition_slugs: { pt: 'contabilidade', en: 'accounting' },
};
const editions: Parameters<typeof CommunityPathways>[0]['editions'] = [
  { id: 'en', slug: 'accounting', title: 'Accounting', language: 'en', description: 'Learn accounting', tags: [], metadata },
  { id: 'pt', slug: 'contabilidade', title: 'Contabilidade', language: 'pt', description: 'Aprende contabilidade', tags: [], metadata },
];

function DelayedPathways() {
  const [loaded, setLoaded] = useState(false);
  useEffect(() => { setLoaded(true); }, []);
  return <CommunityPathways editions={loaded ? editions : []} />;
}

beforeEach(async () => { overview.data = undefined; await i18n.changeLanguage('pt'); });

describe('CommunityPathways', () => {
  it('groups explicit translations and prefers the interface language', () => {
    renderWithProviders(<CommunityPathways editions={editions} />);
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(1);
    expect(screen.getByRole('heading', { name: /Contabilidade/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Começar caminho: Contabilidade' })).toHaveAttribute('href', '/resources/contabilidade');
    expect(screen.getByRole('link', { name: /EN — Accounting/ })).toHaveAttribute('href', '/resources/accounting');
    expect(screen.queryByText('Aprende contabilidade')).not.toBeInTheDocument();
  });

  it('does not link to editions missing from the published results', () => {
    renderWithProviders(<CommunityPathways editions={[editions[0]]} />);
    expect(screen.getByRole('heading', { name: /Accounting/ })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /PT — Contabilidade/ })).not.toBeInTheDocument();
  });

  it('keeps unrelated courses distinct', () => {
    renderWithProviders(<CommunityPathways editions={editions.concat({
      id: 'quality', slug: 'quality', title: 'Quality', language: 'en', description: '', tags: [],
      metadata: { presentation: { kind: 'community_course', layout: 'lesson_reader' }, edition_slugs: { en: 'quality', pt: 'qualidade' } },
    })} />);
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(2);
  });

  it('navigates the horizontal track and disables unavailable directions', () => {
    renderWithProviders(<CommunityPathways editions={editions.concat({
      id: 'quality', slug: 'quality', title: 'Quality', language: 'en', description: '', tags: [],
      metadata: {},
    })} />);
    const track = screen.getByRole('list', { name: 'Caminhos da Comunidade' });
    expect(screen.queryByRole('button', { name: 'Seguinte' })).not.toBeInTheDocument();
    const scrollBy = vi.fn();
    Object.defineProperties(track, {
      clientWidth: { configurable: true, value: 300 },
      scrollWidth: { configurable: true, value: 600 },
      scrollLeft: { configurable: true, writable: true, value: 0 },
      scrollBy: { configurable: true, value: scrollBy },
    });
    fireEvent.scroll(track);
    const previous = screen.getByRole('button', { name: 'Anterior' });
    const next = screen.getByRole('button', { name: 'Seguinte' });
    expect(previous).toBeDisabled();
    expect(next).toBeEnabled();
    fireEvent.click(next);
    expect(scrollBy).toHaveBeenCalledWith({ left: 300 });
    track.scrollLeft = 300;
    fireEvent.scroll(track);
    expect(previous).toBeEnabled();
    expect(next).toBeDisabled();
    fireEvent.click(previous);
    expect(scrollBy).toHaveBeenCalledWith({ left: -300 });
  });

  it('shows only the selected edition progress and resumes the first unfinished lesson', () => {
    overview.data = new Map([['pt', { total: 12, completed: 3, started: 4, nextLesson: 4, updatedAt: '2026-11-28' }]]);
    renderWithProviders(<CommunityPathways editions={editions} />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('value', '3');
    expect(screen.getByText('3/12')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Continuar: Contabilidade' })).toHaveAttribute('href', '/resources/contabilidade?lesson=4');
    expect(screen.getByRole('link', { name: /EN — Accounting/ })).toHaveAttribute('href', '/resources/accounting');
  });

  it('does not show an empty section', () => {
    renderWithProviders(<CommunityPathways editions={[]} />);
    expect(screen.queryByRole('region', { name: 'Caminhos da Comunidade' })).not.toBeInTheDocument();
  });

  it('scrolls to and focuses the section when opened with its anchor', async () => {
    const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollIntoView');
    const scrollIntoView = vi.fn();
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: scrollIntoView });
    try {
      renderWithProviders(<DelayedPathways />, { route: '/courses#community-pathways-heading' });
      const heading = screen.getByRole('heading', { name: 'Caminhos da Comunidade' });
      await waitFor(() => expect(scrollIntoView).toHaveBeenCalledWith({ block: 'start' }));
      expect(document.activeElement).toBe(heading);
    } finally {
      if (original) Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', original);
      else Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
    }
  });
});
