import { describe, expect, it } from 'vitest';
import { confirmedCurricularModules, curricularProgressEnabled, curricularProgressRowSchema, curricularModuleContexts, resolveCurricularModuleContext, summarizeCurricularUnitProgress } from './curricularProgress';

const module = { id: '925da83b-efc8-4ae3-907c-f6a58ccf81c0', slug: 'module', title: 'Module' };
const row = { module_id: module.id, module_slug: module.slug, unit_slug: 'unit', school_year: null, status: 'completed' as const, completed_at: '2026-12-01T00:00:00Z' };

describe('curricular progress contract', () => {
  it('requires an explicit boolean unit opt-in', () => {
    expect(curricularProgressEnabled({ presentation: { curricular_progress: true } })).toBe(true);
    for (const metadata of [null, {}, { presentation: { curricular_progress: 'true' } }, { presentation: { curricular_progress: false } }]) {
      expect(curricularProgressEnabled(metadata)).toBe(false);
    }
  });
  it('supports modules without a school year and deduplicates confirmed module IDs', () => {
    expect(curricularProgressRowSchema.parse(row).school_year).toBeNull();
    expect(confirmedCurricularModules('unit', [module, module], [row, row])).toEqual([{ ...module, completed: true }]);
  });
  it('rejects mismatched, missing and contradictory eligibility', () => {
    expect(confirmedCurricularModules('other-unit', [module], [row])).toEqual([]);
    expect(confirmedCurricularModules('unit', [module], [])).toEqual([]);
    expect(confirmedCurricularModules('unit', [module], [{ ...row, module_slug: 'other' }])).toEqual([]);
    expect(confirmedCurricularModules('unit', [module], [row, { ...row, status: 'in_progress' }])).toEqual([]);
  });
});

describe('module curricular context', () => {
  const enabled = { presentation: { curricular_progress: true } };
  const a = { slug: 'unit-a', title: 'Unit A', courses: { slug: 'course-a' }, metadata: enabled };
  const b = { slug: 'unit-b', title: 'Unit B', courses: { slug: 'course-b' }, metadata: enabled };
  it('only considers explicitly configured linked units and deduplicates contexts', () => {
    const contexts = curricularModuleContexts([a, a, { ...b, metadata: {} }]);
    expect(contexts).toEqual([{ courseSlug: 'course-a', unitSlug: 'unit-a', title: 'Unit A' }]);
    expect(resolveCurricularModuleContext(contexts, '')).toEqual(contexts[0]);
    expect(resolveCurricularModuleContext(contexts, '?course=other&unit=unit-a')).toBeUndefined();
  });
  it('does not silently choose an ambiguous or incomplete context', () => {
    const contexts = curricularModuleContexts([a, b]);
    expect(resolveCurricularModuleContext(contexts, '')).toBeUndefined();
    expect(resolveCurricularModuleContext(contexts, '?course=course-a')).toBeUndefined();
    expect(resolveCurricularModuleContext(contexts, '?course=course-b&unit=unit-a')).toBeUndefined();
    expect(resolveCurricularModuleContext(contexts, '?course=course-b&unit=unit-b')).toEqual(contexts[1]);
  });
});

describe('dashboard curricular unit summaries', () => {
  it('counts unique confirmed modules in the selected unit only', () => {
    const next = { ...row, module_id: 'b6da83b0-efc8-4ae3-907c-f6a58ccf81c0', module_slug: 'next', status: null, completed_at: null };
    expect(summarizeCurricularUnitProgress('unit', [row, row, next, { ...row, unit_slug: 'other' }])).toEqual({ total: 2, completed: 1 });
    expect(summarizeCurricularUnitProgress('missing', [row])).toBeUndefined();
  });
  it('ignores contradictory eligibility instead of reporting invented completion', () => {
    expect(summarizeCurricularUnitProgress('unit', [row, { ...row, status: 'in_progress' }])).toBeUndefined();
    expect(summarizeCurricularUnitProgress('unit', [row, { ...row, module_slug: 'other' }])).toBeUndefined();
  });
});
