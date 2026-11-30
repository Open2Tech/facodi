import { describe, expect, it } from 'vitest';
import { COURSE_EMBLEMS, readCourseEmblem } from './courseEmblem';

describe('course emblem metadata', () => {
  it.each(COURSE_EMBLEMS)('accepts the registered %s emblem', emblem => {
    expect(readCourseEmblem({ presentation: { emblem } })).toBe(emblem);
  });

  it.each([null, {}, [], { presentation: null }, { presentation: [] },
    { presentation: { emblem: 'https://example.com/image' } },
    { presentation: { emblem: { html: '<svg />' } } },
    { presentation: { emblem: '__proto__' } },
  ])('ignores malformed or unregistered values (%j)', metadata => {
    expect(readCourseEmblem(metadata)).toBeUndefined();
  });

  it('coexists with other public presentation settings', () => {
    expect(readCourseEmblem({ presentation: { emblem: 'education', sections: ['official_fuc'], curriculum: 'terms' } })).toBe('education');
  });
});
