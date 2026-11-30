import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import i18n from '@/i18n/config';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { CommunityReviewOverview } from './CommunityReviewOverview';

vi.mock('@/features/auth/useAuth', () => ({ useAuth: () => ({ user: { id: 'student' } }) }));
vi.mock('@/features/courses/queries/useCourses', () => ({
  useCommunityCourses: () => ({ data: [{ id: 'course', slug: 'public-path', title: 'Public pathway' }] }),
}));
vi.mock('@/features/courses/queries/useCommunityReviewResults', () => ({
  useCommunityReviewResults: () => ({ data: [{ course_id: 'course', question_count: 2, correct_count: 1, missed_module_ids: ['module'], updated_at: '2026-11-30' }] }),
}));
vi.mock('@/features/courses/queries/useLinkedCatalogAssets', () => ({
  useLinkedCatalogAssets: () => ({ data: [{ id: 'module', title: '1 · Topic' }] }),
}));

describe('community review overview locales', () => {
  it.each([
    ['pt', 'Revisões dos caminhos comunitários', 'Temas a rever'],
    ['en', 'Community pathway reviews', 'Topics to revisit'],
    ['es', 'Repasos de los itinerarios comunitarios', 'Temas para repasar'],
    ['fr', 'Révisions des parcours communautaires', 'Thèmes à revoir'],
  ])('renders the %s labels without changing review results', async (language, heading, topics) => {
    await i18n.changeLanguage(language);
    renderWithProviders(<CommunityReviewOverview />);
    expect(screen.getByRole('region', { name: heading })).toBeVisible();
    expect(screen.getByText(topics + ' · 1')).toBeVisible();
    expect(screen.getByText('1/2 · 50%')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Topic' })).toBeVisible();
  });
});
