import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { UnitComposedStudyPath } from '@/components/course/UnitComposedStudyPath';

vi.mock('@/features/sequences/useSequences', () => ({
  useMySequences: () => ({ isSuccess: false }),
}));

const config = { sections: [], supplementarySequenceSlugs: [], guideModuleSlugs: ['language-study', 'unavailable'] };
const modules = [{ id: 'm1', slug: 'language-study', title: 'Language guide', description: null, sourceUrl: null }];

describe('composed classroom guide context', () => {
  it('opens the linked guide with the selected curricular context', () => {
    renderWithProviders(<UnitComposedStudyPath config={config} sequences={[]} modules={modules} courseSlug="languages" unitSlug="intro" />);
    expect(screen.getByRole('link', { name: 'Language guide' })).toHaveAttribute('href', '/modules/language-study?course=languages&unit=intro');
    expect(screen.getAllByRole('link')).toHaveLength(1);
  });
  it('keeps the canonical guide route if the context is incomplete', () => {
    renderWithProviders(<UnitComposedStudyPath config={config} sequences={[]} modules={modules} courseSlug="languages" />);
    expect(screen.getByRole('link', { name: 'Language guide' })).toHaveAttribute('href', '/modules/language-study');
  });
});
