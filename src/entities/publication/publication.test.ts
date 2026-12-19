import { describe, expect, it } from 'vitest';
import { factsToLines, linesToFacts, linesToSources, localizedPublication, publicationFormDefaults, publicationFormToRow, publicationGaps } from './publication';

const original = { original_language: 'pt', title: 'Título', summary: 'Resumo', body_html: '<p>Texto</p>', sources: [{ label: 'Fonte', url: 'https://example.org' }] };

describe('localizedPublication', () => {
  it('uses a translation only when it has its own title and flags the fallback otherwise', () => {
    expect(localizedPublication(original, { title: 'Title', summary: 'Summary' }, 'en'))
      .toMatchObject({ language: 'en', fallback: false, title: 'Title', summary: 'Summary', bodyHtml: '<p>Texto</p>' });
    expect(localizedPublication(original, { title: ' ', summary: 'Summary' }, 'en'))
      .toMatchObject({ language: 'pt', fallback: true, title: 'Título', summary: 'Resumo' });
    expect(localizedPublication(original, null, 'pt')).toMatchObject({ language: 'pt', fallback: false });
  });

  it('keeps sourced figures, drops malformed ones and labels untranslated figures with their own language', () => {
    const withFacts = {
      ...original,
      key_facts: [
        { value: '≈300', label: 'participantes', source: 'https://sea-eu.org/x' },
        { value: '9', label: 'universidades', source: 'javascript:alert(1)' },
        { value: ' ', label: 'vazio' }, 'texto',
      ],
    };
    const pt = localizedPublication(withFacts, null, 'pt');
    expect(pt.keyFacts).toEqual([
      { value: '≈300', label: 'participantes', source: 'https://sea-eu.org/x' },
      { value: '9', label: 'universidades', source: null },
    ]);
    expect(localizedPublication(withFacts, { title: 'Title' }, 'en')).toMatchObject({ language: 'en', keyFactsLanguage: 'pt' });
    expect(localizedPublication(withFacts, { title: 'Title', key_facts: [{ value: '≈300', label: 'participants' }] }, 'en'))
      .toMatchObject({ keyFacts: [{ value: '≈300', label: 'participants', source: null }], keyFactsLanguage: 'en' });
  });
});

describe('editorial form conversion', () => {
  it('parses "label | url" lines and drops unsafe or malformed references', () => {
    expect(linesToSources('Odoo | archive | https://facodi.odoo.com/blog\nlocal | /about\nbad | javascript:alert(1)\nno pipe'))
      .toEqual([{ label: 'Odoo | archive', url: 'https://facodi.odoo.com/blog' }, { label: 'local', url: '/about' }]);
  });

  it('reads figures as "value | label | url" lines and writes them back the same way', () => {
    const facts = linesToFacts('≈300 | participantes | https://sea-eu.org/x\n9 | universidades | parceiras\nsem rótulo\n | vazio');
    expect(facts).toEqual([
      { value: '≈300', label: 'participantes', source: 'https://sea-eu.org/x' },
      { value: '9', label: 'universidades | parceiras', source: null },
    ]);
    expect(factsToLines(facts)).toBe('≈300 | participantes | https://sea-eu.org/x\n9 | universidades | parceiras');
  });

  it('keeps untouched translation fields, skips the original locale and untitled translations', () => {
    const previous = { en: { title: 'Old', sources: [{ label: 'EN', url: 'https://example.org/en' }] }, pt: { title: 'self' } };
    const values = publicationFormDefaults({
      slug: 'a', category: 'event', original_language: 'pt', title: 'T', summary: 'S', body_html: '', published_on: '2026-05-01',
      date_precision: 'month', cover_image_url: null, cover_image_alt: null, tags: [], sources: [], seo_title: null, seo_description: null,
      translations: previous,
    }, '2026-12-19');
    values.translations.en.title = ' New ';
    values.translations.es.summary = 'sin título';
    values.tags = 'SEA-EU, sea-eu , Gdańsk';
    const row = publicationFormToRow(values, previous);
    expect(row.translations).toEqual({ en: { title: 'New', summary: '', body_html: '', sources: previous.en.sources } });
    expect(row.tags).toEqual(['sea-eu', 'gdańsk']);
    expect(row.cover_image_url).toBeNull();
  });
});

describe('publicationGaps', () => {
  it('lists what is still thin without blocking publication', () => {
    expect(publicationGaps({ ...original, translations: {}, cover_image_url: null, seo_title: null, seo_description: null, people_count: 0 }))
      .toEqual(['translation', 'cover', 'seo', 'people']);
    expect(publicationGaps({
      original_language: 'en', translations: { pt: { title: 'PT' } }, cover_image_url: '/c.jpg', sources: original.sources,
      seo_title: 'x', seo_description: null, people_count: 1,
    })).toEqual([]);
  });
});
