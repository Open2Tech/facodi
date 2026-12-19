import { describe, expect, it } from 'vitest';
import { filterFormulas, filterFormulaReferences, readFormulas } from './formulas';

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
  it('searches across reference titles, categories and formula notes', () => {
    const references = [
      { title: 'Análise Matemática II', formulas: readFormulas({ formulas: [item] }) },
      { title: 'Física', formulas: readFormulas({ formulas: [second] }) },
    ];
    expect(filterFormulaReferences(references, 'analise primitivas')).toEqual([references[0]]);
    expect(filterFormulaReferences(references, 'fisica vetores')).toEqual([references[1]]);
    expect(filterFormulaReferences(references, 'estatistica')).toEqual([]);
  });
});
