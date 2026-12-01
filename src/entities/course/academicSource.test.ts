import { describe, expect, it } from 'vitest';
import { readAcademicSource } from './academicSource';

describe('academic source provenance', () => {
  it('classifies original exams and preserves attributed publication metadata', () => {
    expect(readAcademicSource({
      source_first: true, resource_kind: 'exam_practice', publisher: 'OCC',
      author: 'OCC', publication_year: 2025, publication_scope: 'original_link_only',
    })).toEqual({ kind: 'exam', publisher: 'OCC', author: null, year: '2025', originalLinkOnly: true });
  });

  it('omits an author that only repeats the leading publisher name', () => {
    const author = (author: string, publisher: string) =>
      readAcademicSource({ source_first: true, author, publisher })?.author;
    expect(author('CCMAR', 'CCMAR — Universidade do Algarve')).toBeNull();
    expect(author('RTP', 'RTP Notícias')).toBeNull();
    expect(author('RTP', 'RTPortugal')).toBe('RTP');
    expect(author('Pedro Pereira', 'Turismo de Portugal — TravelBI')).toBe('Pedro Pereira');
  });

  it('does not imply provenance for ordinary resources or malformed metadata', () => {
    for (const metadata of [null, [], {}, 'source_first', { source_first: 'true' }]) {
      expect(readAcademicSource(metadata)).toBeNull();
    }
  });

  it('uses a neutral fallback for new or malformed resource kinds', () => {
    expect(readAcademicSource({
      source_first: true, resource_kind: 'constructor', author: ' Researcher ',
      publisher: 7, publication_year: '2025/26', license_verified: true,
    })).toEqual({ kind: 'reference', publisher: null, author: 'Researcher', year: null, originalLinkOnly: false });
  });

  it('groups thesis and research datasets without inventing their authors', () => {
    expect(readAcademicSource({ source_first: true, resource_kind: 'thesis' })?.kind).toBe('research');
    expect(readAcademicSource({ source_first: true, resource_kind: 'public_research_dataset' })?.kind).toBe('research');
  });
});
