import { describe, expect, it } from 'vitest';
import { filterFormulas, readFormulas } from './formulas';

describe('formula references', () => {
  const item = { id: 'one', title: 'Integração por partes', category: 'Integrais', latex: 'uv', notes: 'Primitivas' };
  const second = { id: 'two', title: 'Gradiente', category: 'Vetores', latex: 'nabla f' };
  it('ignores malformed and duplicate entries', () => {
    expect(readFormulas({ formulas: [item, item, null, {}, { ...second, latex: '' }, second] })).toEqual([item, { ...second, notes: '' }]);
    expect(readFormulas(null)).toEqual([]);
  });
  it('searches accent-insensitively and combines category and terms', () => {
    const formulas = readFormulas({ formulas: [item, second] });
    expect(filterFormulas(formulas, 'integracao primitivas', 'Integrais')).toEqual([item]);
    expect(filterFormulas(formulas, 'nabla')).toEqual([{ ...second, notes: '' }]);
    expect(filterFormulas(formulas, 'integracao', 'Vetores')).toEqual([]);
  });
});
