import { describe, expect, it } from 'vitest';
import { parseConceptDiagram } from './conceptDiagram';

const diagram = {
  version: 1, kind: 'concept_graph', title: 'Ciclo', caption: 'Nota',
  nodes: [{ id: 'a', label: 'Planear' }, { id: 'b', label: 'Executar' }],
  edges: [{ from: 'a', to: 'b', label: 'aplicar' }, { from: 'b', to: 'a', label: 'rever' }],
};

describe('parseConceptDiagram', () => {
  it('resolves directional relations, including cycles', () => {
    expect(parseConceptDiagram(diagram)).toEqual({
      title: 'Ciclo', caption: 'Nota',
      relations: [
        { from: 'Planear', to: 'Executar', label: 'aplicar' },
        { from: 'Executar', to: 'Planear', label: 'rever' },
      ],
    });
  });
  it('supports self relations', () => {
    expect(parseConceptDiagram({ ...diagram, edges: [{ from: 'a', to: 'a', label: 'repetir' }] })?.relations[0])
      .toEqual({ from: 'Planear', to: 'Planear', label: 'repetir' });
  });
  it('rejects malformed or unsupported diagrams', () => {
    for (const value of [null, [], 'text', { ...diagram, version: 2 }, { ...diagram, edges: [] },
      { ...diagram, nodes: [null] }, { ...diagram, nodes: [diagram.nodes[0], diagram.nodes[0]] },
      { ...diagram, edges: [{ from: 'missing', to: 'a', label: 'link' }] },
      { ...diagram, edges: [{ from: 'a', to: 'b', label: 3 }] },
      { ...diagram, nodes: Array.from({ length: 25 }, (_, i) => ({ id: String(i), label: 'node' })) }]) {
      expect(parseConceptDiagram(value)).toBeNull();
    }
  });
  it('keeps content as plain strings for React text rendering', () => {
    expect(parseConceptDiagram({ ...diagram, title: '<b>Texto</b>' })?.title).toBe('<b>Texto</b>');
  });
});
