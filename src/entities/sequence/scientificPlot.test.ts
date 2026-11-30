import { describe, expect, it } from 'vitest';
import { parseScientificPlot, plotBounds } from './scientificPlot';

const valid = { version: 1, kind: 'line_plot', title: 'Função', xLabel: 'x', yLabel: 'y', caption: 'Exemplo',
  series: [{ label: 'f(x)', points: [[-1, 1], [0, 0], [1, 1]] }] };
describe('scientific plots', () => {
  it('parses finite ordered data and computes bounds', () => {
    const plot = parseScientificPlot(valid);
    expect(plot).not.toBeNull();
    expect(plotBounds(plot!)).toEqual({ minX: -1, maxX: 1, minY: 0, maxY: 1 });
  });
  it('pads constant series', () => {
    const plot = parseScientificPlot({ ...valid, series: [{ label: 'constant', points: [[0, 3], [1, 3]] }] });
    expect(plotBounds(plot!)).toEqual({ minX: 0, maxX: 1, minY: 2, maxY: 4 });
  });
  it('rejects unsupported or malformed data', () => {
    for (const value of [null, [], { ...valid, version: 2 }, { ...valid, series: [] },
      ...[[[0, 0], [0, 1]], [[1, 0], [0, 1]], [[0, 0], [1, Infinity]], [[0, 0], [1, '2']], [[0, 1]], [[0, 0], [1, 1e13]]]
        .map(points => ({ ...valid, series: [{ label: 'x', points }] })),
    ]) expect(parseScientificPlot(value)).toBeNull();
  });
});
