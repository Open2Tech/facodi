import { describe, expect, it } from 'vitest';
import { parseCalculusSimulator, eulerDecay, riemannSquare } from './calculusSimulator';

describe('calculus models', () => {
  it('allows only built-in versioned models', () => {
    expect(parseCalculusSimulator({version:1,kind:'euler'})).toBe('euler');
    expect(parseCalculusSimulator({version:1,kind:'riemann'})).toBe('riemann');
    for(const value of [null,[],{version:2,kind:'euler'},{version:1,kind:'eval'}]) expect(parseCalculusSimulator(value)).toBeNull();
  });
  it('matches Euler recurrence and approaches the exact endpoint', () => {
    expect(eulerDecay(2).map(p=>p.approximation)).toEqual([1,0,0]);
    expect(eulerDecay(4)[4].approximation).toBeCloseTo(1/16);
    expect(eulerDecay(20)[20].exact).toBeCloseTo(Math.exp(-2));
    expect(Math.abs(eulerDecay(20)[20].approximation-Math.exp(-2))).toBeLessThan(Math.abs(eulerDecay(4)[4].approximation-Math.exp(-2)));
    expect(eulerDecay(0)).toEqual([]);
  });
  it('computes left, midpoint and right sums with convergence', () => {
    expect(riemannSquare(1,'left')?.approximation).toBe(0);
    expect(riemannSquare(1,'right')?.approximation).toBe(8);
    expect(riemannSquare(1,'midpoint')?.approximation).toBe(2);
    const result=riemannSquare(20,'midpoint')!;
    expect(result.exact).toBe(8/3);
    expect(result.approximation).toBeCloseTo(8/3,2);
    expect(riemannSquare(0,'left')).toBeNull();
  });
});
