import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useRef, useState } from 'react';
import { Link, MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { useCatalogContinuity } from './useCatalogContinuity';

function Catalogue({ delayed = false }: { delayed?: boolean }) {
  const results = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(!delayed);
  const remember = useCatalogContinuity(results, ready);
  return <div ref={results} tabIndex={-1} onClickCapture={remember}>{ready
    ? <Link to="/resources/item">Selected result</Link>
    : <button onClick={() => setReady(true)}>Load results</button>}</div>;
}
function Detail({ url }: { url: string }) {
  const navigate = useNavigate();
  return <><button onClick={() => navigate(-1)}>Browser back</button><Link to={url} state={{ restoreCatalog: true }}>Return</Link><Link to={url}>Fresh catalogue</Link></>;
}
function setup(url: string) {
  const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  render(<MemoryRouter initialEntries={[{ pathname: '/resources', search: url.split('?')[1] ? '?' + url.split('?')[1] : '', key: url }]}>
    <Routes><Route path="/resources" element={<Catalogue />} /><Route path="/resources/item" element={<Detail url={url} />} /></Routes>
  </MemoryRouter>);
  return scroll;
}
afterEach(() => vi.restoreAllMocks());

describe('catalogue navigation continuity', () => {
  it.each(['Browser back', 'Return'])('restores selected result and focus on %s', async label => {
    const scroll = setup('/resources?search=' + encodeURIComponent(label));
    fireEvent.click(screen.getByRole('link', { name: 'Selected result' }));
    fireEvent.click(screen.getByText(label));
    await waitFor(() => expect(scroll).toHaveBeenCalledWith({ top: 0, behavior: 'instant' }));
    expect(screen.getByRole('link', { name: 'Selected result' })).toHaveFocus();
  });
  it('does not restore scroll for fresh catalogue navigation', async () => {
    const scroll = setup('/resources?search=fresh');
    fireEvent.click(screen.getByRole('link', { name: 'Selected result' }));
    fireEvent.click(screen.getByRole('link', { name: 'Fresh catalogue' }));
    await new Promise(resolve => requestAnimationFrame(resolve));
    expect(scroll).not.toHaveBeenCalled();
  });
});
