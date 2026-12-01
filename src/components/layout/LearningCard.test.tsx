import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { LearningCard, LearningCardTitle, learningCardClass } from './LearningCard';

describe('shared learning card', () => {
  it('preserves contextual links and heading semantics', () => {
    renderWithProviders(<LearningCard tone="module" to="/modules/guide?course=course-a&unit=unit-a">
      <LearningCardTitle as="h3">Guide</LearningCardTitle>
    </LearningCard>);
    expect(screen.getByRole('heading', { name: 'Guide', level: 3 })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Guide' })).toHaveAttribute('href', '/modules/guide?course=course-a&unit=unit-a');
    expect(screen.getAllByRole('link')).toHaveLength(1);
  });

  it('preserves safe external navigation and falls back for unsafe destinations', () => {
    renderWithProviders(<>
      <LearningCard to="/resources/reference" external="https://example.org/reference">Source</LearningCard>
      <LearningCard to="/resources/unsafe" external="javascript:alert(1)">Fallback</LearningCard>
    </>);
    expect(screen.getByRole('link', { name: 'Source' })).toHaveAttribute('href', 'https://example.org/reference');
    expect(screen.getByRole('link', { name: 'Source' })).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.getByRole('link', { name: 'Source' })).toHaveAttribute('target', '_blank');
    expect(screen.getByRole('link', { name: 'Fallback' })).toHaveAttribute('href', '/resources/unsafe');
  });

  it('shares content accents and visible keyboard focus', () => {
    expect(learningCardClass('video')).toContain('border-t-brand-pink');
    expect(learningCardClass('playlist')).toContain('border-t-brand-pink');
    expect(learningCardClass('module')).toContain('border-t-brand-mint');
    expect(learningCardClass('external_resource')).toContain('border-t-brand-cyan');
    expect(learningCardClass('module')).toContain('focus-visible:ring-2');
  });
});
