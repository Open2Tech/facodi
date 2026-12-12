import { describe, expect, it } from 'vitest';
import { catalogReturnLinkState, catalogReturnPath, mobileTabs, projectSourceUrl, safeExternalUrl, safeReturnPath } from '@/shared/lib/navigation';

describe('safe navigation', () => {
  it.each(['//evil.test', '/\\evil.test', 'https://evil.test', '/auth/callback', '/%2f%2fevil.test', '/admin\n', '/videos', '/login?next=/admin', '/sequences/a/b', '/resources/%2f%2fevil.test', '/resources/', '/modules/a/b', '/modules/%2f%2fevil.test', '/labs/other', '/my/unknown', '//evil.test/labs'])('rejects unsafe or obsolete return destination %s', value => {
    expect(safeReturnPath(value)).toBe('/my');
  });
  it('preserves approved internal destinations and search', () => {
    expect(safeReturnPath('/editor?view=courses')).toBe('/editor?view=courses');
    expect(safeReturnPath('/my/notes?q=algebra#results')).toBe('/my/notes?q=algebra#results');
    expect(safeReturnPath('/notes#results')).toBe('/my/notes#results');
    expect(safeReturnPath('/profile')).toBe('/my/profile');
    expect(safeReturnPath('/barbarizador?course=lesti&unit=19411008')).toBe('/my/barbarizadores?course=lesti&unit=19411008');
    expect(safeReturnPath('/labs?model=first_law#practice')).toBe('/labs?model=first_law#practice');
    expect(safeReturnPath('/editor/study-paths?status=accepted')).toBe('/editor/study-paths?status=accepted');
    expect(safeReturnPath('/editor/course-quality')).toBe('/editor/course-quality');
    expect(safeReturnPath('/editor/sequence-order')).toBe('/editor/sequence-order');
    expect(safeReturnPath('/community/join')).toBe('/community/join');
    expect(safeReturnPath('/playlists/submit')).toBe('/playlists/submit');
    expect(safeReturnPath('/sequences/facodi-playlist-git?v=v1')).toBe('/sequences/facodi-playlist-git?v=v1');
    expect(safeReturnPath('/courses/ifes-cariacica-administracao-integrado-2026')).toBe('/courses/ifes-cariacica-administracao-integrado-2026');
    expect(safeReturnPath('/courses/ifes-cariacica-administracao-integrado-2026/units/matematica')).toBe('/courses/ifes-cariacica-administracao-integrado-2026/units/matematica');
    expect(safeReturnPath('/resources/intro-to-sql#timestamp-90')).toBe('/resources/intro-to-sql#timestamp-90');
    expect(safeReturnPath('/modules/algebra?notes=module#practice')).toBe('/modules/algebra?notes=module#practice');
    expect(safeReturnPath('//example.invalid/courses/ifes-cariacica-administracao-integrado-2026')).toBe('/my');
    expect(safeReturnPath('/resources/intro-to-sql')).toBe('/resources/intro-to-sql');
  });
  it('permits HTTP resource links but not executable, local or credentialed URLs', () => {
    expect(safeExternalUrl('https://example.test/lesson')).toBe('https://example.test/lesson');
    for (const value of ['javascript:alert(1)', 'data:text/html,test', 'file:///etc/passwd', 'https://user:pass@example.test', 'bad']) expect(safeExternalUrl(value)).toBeUndefined();
  });
  it('only restores an internal origin for the expected catalogue', () => {
    const fallback = '/resources?type=module';
    expect(catalogReturnPath({ catalogReturn: '/resources?type=video&search=algebra&page=2#resource-library' }, fallback))
      .toBe('/resources?type=video&search=algebra&page=2#resource-library');
    for (const state of [null, {}, { catalogReturn: 1 }, { catalogReturn: '//evil.test/resources' },
      { catalogReturn: '/\\evil.test/resources' }, { catalogReturn: 'https://evil.test/resources' },
      { catalogReturn: '/resources/other' }, { catalogReturn: '/courses?search=algebra' }]) {
      expect(catalogReturnPath(state, fallback)).toBe(fallback);
    }
  });
});

describe('projectSourceUrl', () => {
  it('localises only the public FACODI editorial archive', () => {
    const pt = 'https://edu-facodi.odoo.com/pt_PT/noticias/facodi-apresentada-em-gdansk';
    const en = 'https://edu-facodi.odoo.com/en/noticias/facodi-apresentada-em-gdansk';
    expect(projectSourceUrl(pt, 'en-GB')).toBe(en);
    expect(projectSourceUrl(en, 'pt-PT')).toBe(pt);
    expect(projectSourceUrl(pt, 'es')).toBe(pt);
    expect(projectSourceUrl(pt, 'fr')).toBe(pt);
    expect(projectSourceUrl('https://edu-facodi.odoo.com/noticias', 'en')).toBe('https://edu-facodi.odoo.com/en/noticias');
    expect(projectSourceUrl('https://github.com/Open2Tech/facodi', 'en')).toBe('https://github.com/Open2Tech/facodi');
    expect(projectSourceUrl('https://edu-facodi.odoo.com/my/home', 'en')).toBe('https://edu-facodi.odoo.com/my/home');
    expect(projectSourceUrl('https://edu-facodi.odoo.com.example.test/pt_PT/noticias', 'en')).toBe('https://edu-facodi.odoo.com.example.test/pt_PT/noticias');
    expect(projectSourceUrl('javascript:alert(1)', 'en')).toBeUndefined();
  });
});

it('only marks explicit catalogue returns with a valid matching origin', () => {
  expect(catalogReturnLinkState({ catalogReturn: '/resources?type=video&page=2' }, '/resources')).toEqual({ restoreCatalog: true });
  expect(catalogReturnLinkState({ catalogReturn: '/resources' }, '/resources')).toEqual({ restoreCatalog: true });
  expect(catalogReturnLinkState({ catalogReturn: '//evil.test/resources' }, '/resources')).toBeUndefined();
  expect(catalogReturnLinkState({ catalogReturn: '/courses' }, '/resources')).toBeUndefined();
  expect(catalogReturnLinkState(undefined, '/resources')).toBeUndefined();
});

const activeTab = (hasAccount: boolean, path: string) => mobileTabs(hasAccount).filter(tab => tab.active(path)).map(tab => tab.key);

describe('mobileTabs', () => {
  it('routes accounts to the personal area and guests to public pages', () => {
    expect(mobileTabs(true).map(tab => tab.to)).toEqual(['/my', '/courses', '/sequences', '/cultura', '/my/notes']);
    expect(mobileTabs(false).map(tab => tab.to)).toEqual(['/', '/courses', '/sequences', '/cultura', '/notes']);
  });

  it('marks exactly one area for nested routes', () => {
    expect(activeTab(true, '/my/notes/abc')).toEqual(['notes']);
    expect(activeTab(true, '/my/barbarizadores')).toEqual(['home']);
    expect(activeTab(false, '/units/x')).toEqual(['explore']);
    expect(activeTab(false, '/coursesx')).toEqual([]);
    expect(activeTab(false, '/my')).toEqual([]);
  });
});
