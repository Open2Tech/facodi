import { describe, expect, it } from 'vitest';
import { confirmedCurricularModules, curricularProgressEnabled, curricularProgressRowSchema } from './curricularProgress';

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
