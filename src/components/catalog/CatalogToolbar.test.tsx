import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { CatalogHeader } from './CatalogToolbar';

describe('CatalogHeader', () => {
  it('keeps the catalog heading, description and zero count visible', () => {
    renderWithProviders(<CatalogHeader title="Courses" description="Browse courses" total={0} />);
    expect(screen.getByRole('heading', { level: 1, name: 'Courses' })).toBeVisible();
    expect(screen.getByText('Browse courses')).toBeVisible();
    expect(screen.getByText(/0/)).toBeVisible();
  });

  it('supports a resource navigation action without adding a count', () => {
    renderWithProviders(<CatalogHeader accent="resources" title="Library" description="Browse resources"
      action={<a href="#resource-library">Skip to library</a>} />);
    expect(screen.getByRole('heading', { level: 1, name: 'Library' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Skip to library' })).toHaveAttribute('href', '#resource-library');
    expect(screen.queryByText(/0/)).not.toBeInTheDocument();
  });
});
