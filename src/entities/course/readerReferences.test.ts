import { describe, expect, it } from 'vitest';
import { readerReferences } from './lessonReader';

describe('readerReferences', () => {
  it('preserves primary and supplementary reference order without duplicates', () => {
    expect(readerReferences({ references: ['https://example.org/a', 'https://example.org/b'] }, 'https://example.org/a')).toEqual(['https://example.org/a', 'https://example.org/b']);
  });
  it('rejects unsafe URLs, credentials and malformed metadata entries', () => {
    expect(readerReferences({ references: ['javascript:alert(1)', 'https://user:pass@example.org', 42, null, '/local', 'https://example.org/ok'] })).toEqual(['https://example.org/ok']);
    expect(readerReferences(null)).toEqual([]);
    expect(readerReferences({ references: 'https://example.org' })).toEqual([]);
  });
});
