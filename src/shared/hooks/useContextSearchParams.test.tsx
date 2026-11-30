import { describe, expect, it } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { render } from '@testing-library/react';
import { useContextSearchParams } from './useContextSearchParams';

function Probe() {
  const [params, setParams] = useContextSearchParams();
  const location = useLocation();
  return <>
    <p>{location.pathname + location.search + location.hash}</p>
    <p>{String(location.state?.catalogReturn)}</p>
    <button type="button" onClick={() => setParams(next => { next.set('tag', 'math'); return next; })}>Filter</button>
    <button type="button" onClick={() => setParams(next => { next.delete('q'); next.delete('tag'); next.delete('view'); return next; })}>Clear</button>
    <span>{params.get('q')}</span>
  </>;
}

describe('context search parameters', () => {
  it('retains the fragment, route origin and unrelated parameters when filters change', () => {
    render(<MemoryRouter initialEntries={[{ pathname: '/notes', search: '?q=algebra&view=pinned&source=course', hash: '#notebook-filters', state: { catalogReturn: '/courses' } }]}><Probe /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: 'Filter' }));
    expect(screen.getByText('/notes?q=algebra&view=pinned&source=course&tag=math#notebook-filters')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(screen.getByText('/notes?source=course#notebook-filters')).toBeVisible();
    expect(screen.getByText('/courses')).toBeVisible();
  });
});
