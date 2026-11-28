import { describe, expect, it } from 'vitest';
import { readDocumentationScreens, documentationScreenUrl } from './lessonReader';

const screen = { version: '19.0', original: 'bom-example.png', alt: 'Bill of materials', caption: 'Inspect components' };
describe('documentation screens', () => {
  it('accepts only known documentation versions and safe PNG filenames', () => {
    const result = readDocumentationScreens({ documentation_screens: [screen, screen, { ...screen, original: '../secret.png' }, { ...screen, version: '21.0' }, { ...screen, original: 'https://example.org/x.png' }, { ...screen, version: '20.0' }] });
    expect(result).toHaveLength(2);
    expect(documentationScreenUrl(result[0])).toBe('https://www.odoo.com/documentation/19.0/_images/bom-example.png');
    expect(documentationScreenUrl(result[1])).toBe('https://www.odoo.com/documentation/20.0/_images/bom-example.png');
  });
  it('limits images and handles absent or invalid metadata', () => {
    expect(readDocumentationScreens(null)).toEqual([]);
    expect(readDocumentationScreens({ documentation_screens: 'bad' })).toEqual([]);
    expect(readDocumentationScreens({ documentation_screens: Array.from({ length: 7 }, (_, i) => ({ ...screen, original: 'example-' + i + '.png' })) })).toHaveLength(4);
  });
});
