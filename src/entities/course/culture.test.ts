import { describe, expect, it } from 'vitest';
import { cultureInfo, cultureSequences, cultureSourceEvidence, readCultureParams, readCultureView } from './culture';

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

it('distinguishes source observations from editorial approval and rejects unsafe provenance links', () => {
  expect(cultureSourceEvidence({ provider_observation: { method: 'youtube_oembed', outcome: 'metadata_found', http_status: 200 } }).observed).toBe(false);
  const evidence = cultureSourceEvidence({
    provider_observation: { method: 'youtube_oembed', outcome: 'metadata_found', http_status: 200, observed_title: 'Spring', observed_author: 'Blender Studio', editorial_approval: false },
    source_documentation: { publisher_url: 'https://studio.blender.org/films/', additional_url: 'javascript:alert(1)' },
  });
  expect(evidence.observed).toBe(true);
  expect(evidence.publisher).toBe('https://studio.blender.org/films/');
  expect(evidence.additional).toBeNull();
  expect(evidence).not.toHaveProperty('approved');
});

 it('selects only the cultural view and nonempty native public cultural sequences', () => {
  expect(readCultureView(new URLSearchParams('view=paths'))).toBe('paths');
  expect(readCultureView(new URLSearchParams('view=anything'))).toBe('videos');
  const valid = { slug: 'cultura-percurso-lusofonia', itemCount: 3 };
  expect(cultureSequences([valid, { slug: 'cultura-percurso-draft', itemCount: 0 },
    { slug: 'regular-sequence', itemCount: 7 }, { slug: 'cultura-percurso-', itemCount: 2 },
    { slug: 'cultura-percurso-other', itemCount: NaN }])).toEqual([valid]);
});
