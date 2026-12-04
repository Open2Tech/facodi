import { describe, expect, it } from 'vitest';
import { courseMaterialsPath, moduleInUnitPath, nativeStudyModulePath, sequenceInUnitPath, unitPath } from './course.paths';

describe('FACODI course material deep links', () => {
  it('opens the course materials section', () => {
    expect(courseMaterialsPath('ctesp-contabilidade'))
      .toBe('/courses/ctesp-contabilidade#course-materials');
  });

  it('selects the exact UC slug using a shareable query parameter', () => {
    const link = courseMaterialsPath('engenharia-eletrotecnica-computadores', 'algoritmos-e-estrutura-de-dados');
    expect(link).toBe('/courses/engenharia-eletrotecnica-computadores?materialsUnit=algoritmos-e-estrutura-de-dados#course-materials');
    const url = new URL(link, 'https://facodi.com');
    expect(url.searchParams.get('materialsUnit')).toBe('algoritmos-e-estrutura-de-dados');
    expect(url.hash).toBe('#course-materials');
  });

  it('encodes reserved characters in the course and UC slugs', () => {
    const link = courseMaterialsPath('curso exemplo', 'tópico & prática');
    expect(link).toBe('/courses/curso%20exemplo?materialsUnit=t%C3%B3pico%20%26%20pr%C3%A1tica#course-materials');
  });

  it('shares a keyword search without requiring a selected UC', () => {
    expect(courseMaterialsPath('lesti', null, 'álgebra linear'))
      .toBe('/courses/lesti?materialsSearch=%C3%A1lgebra%20linear#course-materials');
  });

  it('shares a combined UC and keyword filter with safe query encoding', () => {
    const link = courseMaterialsPath('ctesp-contabilidade', 'contabilidade-financeira-i', 'IVA & IRC');
    expect(link).toBe('/courses/ctesp-contabilidade?materialsUnit=contabilidade-financeira-i&materialsSearch=IVA%20%26%20IRC#course-materials');
    const parsed = new URL(link, 'https://facodi.com');
    expect(parsed.searchParams.get('materialsUnit')).toBe('contabilidade-financeira-i');
    expect(parsed.searchParams.get('materialsSearch')).toBe('IVA & IRC');
  });

  it('omits blank search terms and preserves the legacy UC-only URL', () => {
    expect(courseMaterialsPath('lesti', 'algebra', '   '))
      .toBe('/courses/lesti?materialsUnit=algebra#course-materials');
  });

  it('preserves the existing UC route contract', () => {
    expect(unitPath('ctesp-contabilidade', 'contabilidade-geral'))
      .toBe('/courses/ctesp-contabilidade/units/contabilidade-geral');
  });
});

describe('contextual sequence navigation', () => {
  it('keeps course, UC and lesson in a shareable URL', () => {
    const url = new URL(sequenceInUnitPath('edo-1', 'lesti', '19411008', 'video-1'), 'https://facodi.com');
    expect(url.pathname).toBe('/sequences/edo-1');
    expect(url.searchParams.get('course')).toBe('lesti');
    expect(url.searchParams.get('unit')).toBe('19411008');
    expect(url.searchParams.get('v')).toBe('video-1');
  });
  it('preserves special characters without adding an empty lesson parameter', () => {
    const url = new URL(sequenceInUnitPath('seq', 'course & other', 'uc/1'), 'https://facodi.com');
    expect(url.searchParams.get('course')).toBe('course & other');
    expect(url.searchParams.get('unit')).toBe('uc/1');
    expect(url.searchParams.has('v')).toBe(false);
  });
});

describe('contextual module navigation', () => {
  it('keeps the complete course and unit context', () => {
    const url = new URL(moduleInUnitPath('language-study', 'course & other', 'uc/1'), 'https://facodi.com');
    expect(url.pathname).toBe('/modules/language-study');
    expect(url.searchParams.get('course')).toBe('course & other');
    expect(url.searchParams.get('unit')).toBe('uc/1');
  });
  it('uses the canonical route when context is incomplete', () => {
    expect(moduleInUnitPath('language-study')).toBe('/modules/language-study');
    expect(moduleInUnitPath('language-study', 'course')).toBe('/modules/language-study');
    expect(moduleInUnitPath('language-study', undefined, 'uc')).toBe('/modules/language-study');
  });
});


describe('published native study module redirects', () => {
  it('resolves an explicit catalogue slug to the module route', () => {
    expect(nativeStudyModulePath({ native_study_module_slug: 'usp-av-guia-ctr0650' })).toBe('/modules/usp-av-guia-ctr0650');
  });
  it('rejects absent, invalid or external destinations', () => {
    for (const metadata of [null, [], {}, { native_study_module_slug: 7 }, { native_study_module_slug: 'https://example.com' }, { native_study_module_slug: '../admin' }, { native_study_module_slug: '//example.com' }, { native_study_module_slug: 'abc?x=y' }]) {
      expect(nativeStudyModulePath(metadata)).toBeNull();
    }
  });
});
