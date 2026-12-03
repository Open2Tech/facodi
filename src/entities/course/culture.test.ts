import { describe, expect, it } from 'vitest';
import { cultureInfo, readCultureParams } from './culture';

describe('FACODI Cultura', () => {
  it('accepts only supported facets and bounded pagination and search', () => {
    expect(readCultureParams(new URLSearchParams('theme=arts&page=2&q=animação'))).toEqual({ theme: 'arts', page: 2, search: 'animação' });
    expect(readCultureParams(new URLSearchParams('theme=unknown&page=-5'))).toEqual({ theme: '', page: 1, search: '' });
    expect(readCultureParams(new URLSearchParams('page=1e20&q=' + 'x'.repeat(200))).search).toHaveLength(120);
  });
  it('requires the versioned cultural marker and validates the original collection link', () => {
    expect(cultureInfo({ culture: { version: 2, theme: 'arts' } })).toBeNull();
    expect(cultureInfo({ culture: { version: 1, theme: 'history', playlist_id: 'https://evil.example', production_year: '2020' } })).toEqual({
      theme: 'history', collection: null, director: null, year: null, playlist: null,
    });
    expect(cultureInfo({ culture: { version: 1, theme: 'cinema', playlist_id: 'ed876a6f-f44e-452a-b653-7c293a128d02', production_year: 1959 } })?.playlist)
      .toBe('https://open2.tech/playlists/ed876a6f-f44e-452a-b653-7c293a128d02');
  });
});
