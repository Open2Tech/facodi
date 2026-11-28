import { describe, expect, it } from 'vitest';
import { readCoursePresentation } from './coursePresentation';

describe('course presentation metadata', () => {
  it('opts a new course into supported reusable sections', () => {
    expect(readCoursePresentation({ presentation: {
      curriculum: 'placements', unit_labels: 'editorial_steps',
      sections: ['curriculum_archive', 'official_fuc', 'unrecognized', 'official_fuc'],
    } })).toEqual({
      curriculum: 'placements', unitLabels: 'editorial_steps',
      sections: ['curriculum_archive', 'official_fuc'],
    });
  });

  it('defaults to the standard public course layout for missing or malformed data', () => {
    for (const metadata of [null, {}, { presentation: [] }, { presentation: {
      layout: 'lesson_reader', curriculum: 123, unit_labels: 'custom', sections: '<script>',
    } }]) {
      expect(readCoursePresentation(metadata)).toEqual({
        curriculum: 'terms', unitLabels: 'curricular_units', sections: [],
      });
    }
  });
});
