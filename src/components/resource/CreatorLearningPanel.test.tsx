import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import i18n from '@/i18n/config';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { CreatorLearningPanel } from './CreatorLearningPanel';

const learning = {
  isIfesPlaylist: true,
  isVideo: false,
  playlist: { isPending: false, error: null, data: [{
    guide_title: 'Guide', learning_goal: null, guiding_questions: ['Why?'], practical_activity: 'Map it', suggested_deliverable: null,
  }] },
  video: { data: undefined },
};
vi.mock('@/features/courses/queries/usePublicLearning', () => ({ useCreatorLearning: () => learning }));

describe('CreatorLearningPanel', () => {
  afterEach(() => i18n.changeLanguage('pt'));

  it('renders its interface copy in the active locale', async () => {
    await i18n.changeLanguage('en');
    renderWithProviders(<CreatorLearningPanel kind="playlist" slug="facodi-playlist-ifes-x" youtubeId={null} />);
    expect(screen.getByRole('region', { name: 'Learning pathway' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Learn with this sequence' })).toBeInTheDocument();
    expect(screen.getByText('Guiding questions')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /View organised lessons/ })).toHaveAttribute('href', '/sequences/facodi-playlist-ifes-x');
  });
});
