import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { ActiveFilters } from '@/components/catalog/ActiveFilters';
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

  describe('ActiveFilters', () => {
    it('clears filters without submitting a containing form', async () => {
      const reset = vi.fn();
      const submit = vi.fn();
      renderWithProviders(<form onSubmit={event => { event.preventDefault(); submit(); }}>
        <ActiveFilters count={0} filters={[{ key: 'search', label: 'Search', value: 'Algebra' }]}
          onRemove={vi.fn()} onReset={reset} />
      </form>);
      await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
      expect(reset).toHaveBeenCalledOnce();
      expect(submit).not.toHaveBeenCalled();
    });
  });
});
