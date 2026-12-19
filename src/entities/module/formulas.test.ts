import { describe, expect, it } from 'vitest';
import { filterFormulas, readFormulas } from './formulas';

describe('formula references', () => {
  const valid = { id: 'a', title: 'Equação linear', category: 'EDO', latex: 'y\'=x', notes: 'Condição inicial' };
  const metadata = { resource_kind: 'formula_reference', formulas: [valid, null, { ...valid, title: 'Duplicate' }, { ...valid, id: 'b', latex: '' }] };
  it('only reads valid, unique formulas from formula references', () => {
    expect(readFormulas(metadata)).toEqual([valid]);
    expect(readFormulas({ ...metadata, resource_kind: 'other' })).toEqual([]);
    expect(readFormulas(null)).toEqual([]);
  });
  it('matches accents, course titles, notes and multiple tokens', () => {
    const reference = { id: 'm', slug: 'm', title: 'Análise Matemática II', formulas: readFormulas(metadata) };
    expect(filterFormulas(reference, 'analise condicao edo')).toEqual([valid]);
    expect(filterFormulas(reference, 'algebra')).toEqual([]);
  });
});
