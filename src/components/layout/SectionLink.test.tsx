import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { SectionLink } from './SectionLink';

function LocationState() {
  const { hash, search, state } = useLocation();
  return <output>{JSON.stringify({ hash, search, state })}</output>;
}

describe('SectionLink', () => {
  it('keeps router state and focuses the destination below a wrapped header', () => {
    const { container } = render(<MemoryRouter initialEntries={[{ pathname: '/resources', search: '?type=video', state: { catalogReturn: '/courses' } }]}>
      <header data-site-header />
      <SectionLink hash="#library">Jump to library</SectionLink>
      <h2 id="library">Library</h2>
      <LocationState />
    </MemoryRouter>);
    const header = container.querySelector('header')!;
    vi.spyOn(header, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 800, 140));
    const heading = screen.getByRole('heading', { name: 'Library' });
    heading.style.scrollMarginTop = '24px';
    const scroll = vi.fn(() => expect(heading.style.scrollMarginTop).toBe('156px'));
    heading.scrollIntoView = scroll;

    fireEvent.click(screen.getByRole('link', { name: 'Jump to library' }));

    expect(scroll).toHaveBeenCalledOnce();
    expect(heading).toHaveFocus();
    expect(heading).toHaveAttribute('tabindex', '-1');
    expect(heading.style.scrollMarginTop).toBe('24px');
    expect(screen.getByText(JSON.stringify({ hash: '#library', search: '?type=video', state: { catalogReturn: '/courses' } }))).toBeInTheDocument();
  });

  it('scrolls the wrapping label while focusing its native field', () => {
    render(<MemoryRouter>
      <SectionLink hash="#search">Jump to search</SectionLink>
      <label>Search courses<input id="search" type="search" /></label>
    </MemoryRouter>);
    const input = screen.getByRole('searchbox', { name: 'Search courses' });
    const label = input.closest('label')!;
    const scroll = vi.fn();
    label.scrollIntoView = scroll;

    fireEvent.click(screen.getByRole('link', { name: 'Jump to search' }));

    expect(scroll).toHaveBeenCalledWith({ block: 'start', behavior: 'instant' });
    expect(input).toHaveFocus();
    expect(input).not.toHaveAttribute('tabindex');
    expect(label).not.toHaveAttribute('tabindex');
  });
});
