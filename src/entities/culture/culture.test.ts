import { describe, expect, it } from 'vitest';
import { cultureFacetOptions, groupCultureCredits, cultureInfo, cultureWorkFacts, culturePublicCredit, culturePublicationState, cultureSequences, cultureSourceEvidence, readCultureParams, readCultureView } from './culture';

describe('FACODI Cultura', () => {
  it('accepts only supported facets and bounded pagination and search', () => {
    expect(readCultureParams(new URLSearchParams('theme=arts&page=2&q=animação'))).toEqual({ theme: 'arts', page: 2, search: 'animação' });
    expect(readCultureParams(new URLSearchParams('theme=unknown&page=-5'))).toEqual({ theme: '', page: 1, search: '' });
    expect(readCultureParams(new URLSearchParams('page=1e20&q=' + 'x'.repeat(200))).search).toHaveLength(120);
  });
  it('reads bounded country and collection URL filters and deduplicates public facet options', () => {
    expect(readCultureParams(new URLSearchParams('country=PT&collection=UNESCO&page=2'))).toMatchObject({ country: 'PT', collection: 'UNESCO', page: 2 });
    expect(readCultureParams(new URLSearchParams('country=bad&collection=' + 'x'.repeat(241)))).toEqual({ page: 1, search: '', theme: '' });
    expect(cultureFacetOptions([{ country_codes: ['PT', 'BR', 'PT', 'bad'], collection: 'UNESCO' }, { country_codes: null, collection: 'UNESCO' }, { country_codes: ['BR'], collection: '' }]))
      .toEqual({ countries: ['BR', 'PT'], collections: ['UNESCO'] });
  });
  it('requires the versioned cultural marker and validates the original collection link', () => {
    expect(cultureInfo({ culture: { version: 2, theme: 'arts' } })).toBeNull();
    expect(cultureInfo({ culture: { version: 1, theme: 'history', playlist_id: 'https://evil.example', production_year: '2020' } })).toEqual({
      theme: 'history', collection: null, director: null, year: null, playlist: null,
    });
    expect(cultureInfo({ culture: { version: 1, theme: 'cinema', playlist_id: 'ed876a6f-f44e-452a-b653-7c293a128d02', production_year: 1959 } })?.playlist)
      .toBe('https://open2.tech/playlists/ed876a6f-f44e-452a-b653-7c293a128d02');
  });
  it.each(['patrimonio-indigena', undefined])('keeps recorded facts when the filter theme is unavailable (%s)', theme => {
    const culture = { version: 1, theme, collection_title: 'Cultural memory', director: 'Example director', production_year: 2024 };
    expect(cultureInfo({ culture })).toEqual({
      theme: null, collection: 'Cultural memory', director: 'Example director', year: 2024, playlist: null,
    });
    expect(cultureWorkFacts({ culture })).toMatchObject({ collection: 'Cultural memory', director: 'Example director' });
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

describe('cultural publication readiness', () => {
  const object = { published: false, status: 'draft', source_id: 'WhWc3b3KhnY', source_url: 'https://www.youtube.com/watch?v=WhWc3b3KhnY' };
  const video = { youtube_video_id: 'WhWc3b3KhnY', canonical_url: object.source_url, status: 'pending' };
  it('distinguishes draft, partial, identity mismatch and synchronized states', () => {
    expect(culturePublicationState(object, [video])).toBe('draft');
    expect(culturePublicationState({ ...object, status: 'active', published: true }, [video])).toBe('partial');
    expect(culturePublicationState(object, [{ ...video, status: 'published' }])).toBe('partial');
    expect(culturePublicationState(object, [{ ...video, status: 'processed' }])).toBe('partial');
    expect(culturePublicationState(object, [])).toBe('identityMismatch');
    expect(culturePublicationState(object, [video, video])).toBe('identityMismatch');
    expect(culturePublicationState(object, [{ ...video, youtube_video_id: 'wrong' }])).toBe('identityMismatch');
    expect(culturePublicationState({ ...object, status: 'active', published: true }, [{ ...video, status: 'published' }])).toBe('published');
  });
  it('shows only scoped publisher rights evidence with a safe URL and attribution', () => {
    const rights = { scope: 'publisher_project_license', source_url: 'https://studio.blender.org/projects/spring/pages/about/', license: 'CC BY 4.0', attribution: 'Blender Foundation' };
    expect(cultureSourceEvidence({ rights_observation: rights }).rights?.license).toBe('CC BY 4.0');
    expect(cultureSourceEvidence({ rights_observation: { ...rights, source_url: 'javascript:alert(1)' } }).rights).toBeNull();
    expect(cultureSourceEvidence({ rights_observation: { ...rights, attribution: '' } }).rights).toBeNull();
    expect(cultureSourceEvidence({ rights_observation: { ...rights, scope: 'unverified' } }).rights).toBeNull();
  });
});

describe('public cultural credits', () => {
  const metadata = {
    culture: { version: 1, theme: 'arts' },
    culture_release_contract: 'reviewed_video_v1',
    publication_scope: 'original_youtube_reference',
    culture_credit: { license: 'CC BY 4.0', attribution: 'Example producer', source_url: 'https://example.invalid/licence' },
    private_note: 'not rendered',
  };
  it('returns only public credit fields for the reviewed reference scope', () => {
    expect(culturePublicCredit(metadata)).toEqual({ licence: 'CC BY 4.0', attribution: 'Example producer', publisher: null, url: 'https://example.invalid/licence' });
    expect(culturePublicCredit({ ...metadata, publication_scope: 'other' })).toBeNull();
    expect(culturePublicCredit({ ...metadata, culture_release_contract: 'unknown' })).toBeNull();
    expect(culturePublicCredit({ ...metadata, culture: { version: 2, theme: 'arts' } })).toBeNull();
  });
  it('shows owner-authorized original-source attribution without claiming a reviewed licence', () => {
    const owner = { ...metadata, culture_release_contract: 'owner_authorized_reference_v1' };
    expect(culturePublicCredit(owner)).toEqual({ licence: null, attribution: 'Example producer', publisher: null, url: 'https://example.invalid/licence' });
    expect(culturePublicCredit({ ...owner, culture_credit: { attribution: 'UNESCO', source_url: 'https://ich.unesco.org/' } }))
      .toEqual({ licence: null, attribution: 'UNESCO', publisher: null, url: 'https://ich.unesco.org/' });
    expect(culturePublicCredit({ ...owner, publication_scope: 'other' })).toBeNull();
  });
  it('keeps the uploading channel as publisher, never as the work attribution', () => {
    const owner = { ...metadata, culture_release_contract: 'owner_authorized_reference_v1' };
    expect(culturePublicCredit({ ...owner, culture_credit: { publisher: 'University channel', source_url: 'https://example.invalid/v' } }))
      .toEqual({ licence: null, attribution: null, publisher: 'University channel', url: 'https://example.invalid/v' });
    expect(culturePublicCredit({ ...owner, culture_credit: { source_url: 'https://example.invalid/v' } })).toBeNull();
    expect(culturePublicCredit({ ...owner, culture_credit: { attribution: 'UNESCO', source_url: 'javascript:alert(1)' } })).toBeNull();
  });
  it('requires an authorized credit regardless of whether a theme can be displayed', () => {
    const uncategorized = { ...metadata, culture: { version: 1, theme: 'patrimonio-indigena' } };
    expect(culturePublicCredit(uncategorized)).toEqual({ licence: 'CC BY 4.0', attribution: 'Example producer', publisher: null, url: 'https://example.invalid/licence' });
    expect(culturePublicCredit({ ...uncategorized, culture_release_contract: undefined })).toBeNull();
  });
  it('rejects missing credits, unsafe schemes, credentials and oversized values', () => {
    for (const source_url of ['javascript:alert(1)', 'http://example.invalid', 'https://user:pass@example.invalid', 'not a URL']) {
      expect(culturePublicCredit({ ...metadata, culture_credit: { ...metadata.culture_credit, source_url } })).toBeNull();
    }
    expect(culturePublicCredit({ ...metadata, culture_credit: { ...metadata.culture_credit, attribution: ' ' } })).toBeNull();
    expect(culturePublicCredit({ ...metadata, culture_credit: { ...metadata.culture_credit, license: 'x'.repeat(241) } })).toBeNull();
  });
});

describe('cultural work facts', () => {
  const culture = { version: 1, theme: 'cinema', country_codes: ['BR', 'BR', 'bad'],
    production_year: 2007, work_year: 2006, video_publication_year: 2020,
    production_company: 'Example Studio', institution: 'Example Archive',
    runtime_reference_seconds: 6720, runtime_reference_source_url: 'https://example.invalid/film',
    runtime_reference_scope: 'publisher_work_runtime_not_verified_youtube_duration' };
  it('distinguishes production, work and video publication years and sourced work runtime', () => {
    expect(cultureWorkFacts({ culture })).toMatchObject({ countries: ['BR'], year: 2007, workYear: 2006,
      publicationYear: 2020, company: 'Example Studio', institution: 'Example Archive',
      runtime: { seconds: 6720, source: 'https://example.invalid/film' } });
  });
  it('rejects unsourced runtime and keeps studio location separate', () => {
    expect(cultureWorkFacts({ culture: { ...culture, runtime_reference_source_url: 'javascript:alert(1)' } })?.runtime).toBeNull();
    expect(cultureWorkFacts({ culture: { ...culture, runtime_reference_scope: null } })?.runtime).toBeNull();
    expect(cultureWorkFacts({ culture: { ...culture, country_codes: [], production_base_country_code: 'NL',
      production_base_scope: 'studio_location_not_film_nationality' } })).toMatchObject({ countries: [], studio: 'NL' });
    expect(cultureWorkFacts({ culture: { ...culture, production_base_country_code: 'NL' } })?.studio).toBeNull();
    expect(cultureWorkFacts({ culture: { ...culture, version: 2 } })).toBeNull();
  });
});

describe('cultural work credits', () => {
  const person = (id: string) => ({ id });
  const row = (role: string, id: string, sort_order: number, credit_label: string | null = null, source_url = 'https://example.invalid/a') =>
    ({ role, credit_label, source_url, sort_order, profile: person(id) });
  it('puts creators first, merges roles per person and keeps institutions as context', () => {
    const groups = groupCultureCredits([
      row('institution', 'school', 30, 'Degree'),
      row('crew', 'editor', 20, 'Montagem'),
      row('screenwriter', 'ana', 2, null, 'https://example.invalid/b'),
      row('director', 'ana', 1),
      row('unknown', 'ghost', 0),
      { ...row('director', 'nobody', 3), profile: null },
    ]);
    expect(groups.leads).toEqual([{ profile: person('ana'), roles: [{ role: 'director', label: null }, { role: 'screenwriter', label: null }], sources: ['https://example.invalid/a', 'https://example.invalid/b'] }]);
    expect(groups.crew.map(entry => entry.roles)).toEqual([[{ role: 'crew', label: 'Montagem' }]]);
    expect(groups.context.map(entry => entry.profile.id)).toEqual(['school']);
  });
});
