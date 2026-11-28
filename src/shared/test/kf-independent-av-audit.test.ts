import { describe, expect, it } from 'vitest';
import { listedUnitIds, type Candidate } from '../../../supabase/functions/facodi-suggestion-analysis/analysis';

const candidate: Candidate = {
  id: 'unit-1', code: 'ALG', title: 'Álgebra', summary: null, slug: 'alg',
  course_code: 'LESTI', course_slug: 'lesti', course_title: 'LESTI',
};

describe('KF independent audiovisual audit', () => {
  it('keeps the ordinary suggestion deduplication shortcut', () => {
    expect(listedUnitIds(['unit-1', 'unrelated'], [candidate], null)).toEqual(['unit-1']);
    expect(listedUnitIds(['unit-1'], [candidate], 'other')).toEqual([]);
  });
  it('does not treat an existing association as independent confirmation', () => {
    expect(listedUnitIds(['unit-1'], [candidate], null, true)).toEqual([]);
    expect(listedUnitIds(['unit-1'], [candidate], 'unit-1', true)).toEqual([]);
  });
});
