import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { ResourceRelatedList } from './ResourceRelatedList';

const items = [
  { id: 'a', slug: 'lesson-a', title: 'First lesson', description: 'First description' },
  { id: 'b', slug: 'lesson b', title: 'Second lesson', description: null },
];

describe('ResourceRelatedList', () => {
  it('keeps the original order and encodes sequence slugs', () => {
    renderWithProviders(<ResourceRelatedList items={items} numbered destination="sequences" />);
    expect(screen.getByRole('list').tagName).toBe('OL');
    const links = screen.getAllByRole('link');
    expect(links[0]).toHaveAttribute('href', '/sequences/lesson-a');
    expect(links[1]).toHaveAttribute('href', '/sequences/lesson%20b');
    expect(screen.getByText('First description')).toBeVisible();
  });

  it('uses the resource destination and unordered semantics for references', () => {
    renderWithProviders(<ResourceRelatedList items={items} />);
    expect(screen.getByRole('list').tagName).toBe('UL');
    expect(screen.getAllByRole('link')[0]).toHaveAttribute('href', '/resources/lesson-a');
    expect(screen.queryByText('01')).not.toBeInTheDocument();
  });

  it('can preserve a compact playlist lesson list without descriptions', () => {
    renderWithProviders(<ResourceRelatedList items={items} numbered descriptions={false} />);
    expect(screen.getByText('First lesson')).toBeVisible();
    expect(screen.queryByText('First description')).not.toBeInTheDocument();
  });
});
