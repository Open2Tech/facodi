import { describe, expect, it } from 'vitest';
import { citationFiles } from './citation';

describe('citation downloads', () => {
  it('uses explicit attribution and keeps RIS field boundaries intact', () => {
    const files = citationFiles('Acervo\nAU  - X', 'https://example.org/a?x=1&y=2', {
      source_first: true, author: 'João', publication_year: 2025,
    });
    const [ris, json] = files.map(file => decodeURIComponent(file.href.split(',')[1]));
    expect(ris.match(/^AU {2}- /gm)).toHaveLength(1);
    expect(JSON.parse(json)[0]).toMatchObject({ author: [{ literal: 'João' }], issued: { 'date-parts': [[2025]] } });
  });
  it('omits unsupported attribution and rejects unsafe sources', () => {
    expect(citationFiles('A', 'javascript:alert(1)', null)).toEqual([]);
    const file = citationFiles('A', 'https://example.org', null)[1];
    expect(JSON.parse(decodeURIComponent(file.href.split(',')[1]))[0]).not.toHaveProperty('author');
  });
});
