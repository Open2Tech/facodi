import { describe, expect, it } from 'vitest';
import { parseSimulator, quadraticSamples, vectorSum } from './simulator';

describe('sequence simulators', () => {
  it('accepts only versioned built-in models', () => {
    expect(parseSimulator({version:1,kind:'quadratic'})).toBe('quadratic');
    expect(parseSimulator({version:1,kind:'vector_sum'})).toBe('vector_sum');
    for (const v of [null, [], {version:2,kind:'quadratic'}, {version:1,kind:'eval'}, {kind:'vector_sum'}]) expect(parseSimulator(v)).toBeNull();
  });
  it('samples the parabola with its vertex and orientation', () => {
    const p = quadraticSamples(-2,1,3);
    expect(p).toHaveLength(81);
    expect(p[50]).toEqual([1,3]);
    expect(p[40]).toEqual([0,1]);
    expect(quadraticSamples(0,0,2).every(([,y]) => y === 2)).toBe(true);
  });
  it('adds vectors including cancellation and computes magnitude', () => {
    expect(vectorSum(1,2,2,2)).toEqual({x:3,y:4,magnitude:5});
    expect(vectorSum(2,-3,-2,3)).toEqual({x:0,y:0,magnitude:0});
  });
});
