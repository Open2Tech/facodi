import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { LearningCard, LearningCardTitle, learningCardPrimaryLink } from './LearningCard';

describe('shared learning card', () => {
  it('preserves contextual links and heading semantics', () => {
    renderWithProviders(<LearningCard tone="module" to="/modules/guide?course=course-a&unit=unit-a">
      <LearningCardTitle as="h3">Guide</LearningCardTitle>
    </LearningCard>);
    expect(screen.getByRole('heading', { name: 'Guide', level: 3 })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Guide' })).toHaveAttribute('href', '/modules/guide?course=course-a&unit=unit-a');
    expect(screen.getAllByRole('link')).toHaveLength(1);
    expect(screen.getByRole('heading', { name: 'Guide' })).toHaveClass('[overflow-wrap:anywhere]');
    expect(screen.getByRole('link', { name: 'Guide' })).toHaveClass('bg-card', 'text-card-foreground');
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
    renderWithProviders(<>
      <LearningCard tone="video" to="/resources/video">Video</LearningCard>
      <LearningCard tone="playlist" to="/sequences/playlist">Playlist</LearningCard>
      <LearningCard tone="module" to="/modules/module">Module</LearningCard>
      <LearningCard tone="external_resource" to="/resources/external">External</LearningCard>
    </>);
    expect(screen.getByRole('link', { name: 'Video' })).toHaveClass('border-t-brand-pink');
    expect(screen.getByRole('link', { name: 'Playlist' })).toHaveClass('border-t-brand-pink');
    expect(screen.getByRole('link', { name: 'Module' })).toHaveClass('border-t-brand-mint', 'focus-visible:ring-2');
    expect(screen.getByRole('link', { name: 'External' })).toHaveClass('border-t-brand-cyan');
  });
});

it('keeps the stretched-link keyboard ring on the focused link pseudo-element', () => {
  expect(learningCardPrimaryLink.split(' ')).toEqual(expect.arrayContaining(['after:inset-0', 'focus-visible:after:ring-2', 'focus-visible:after:ring-inset']));
  expect(learningCardPrimaryLink.split(' ')).not.toContain('after:focus-visible:ring-2');
});
