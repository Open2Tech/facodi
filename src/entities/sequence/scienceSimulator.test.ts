import { describe, expect, it } from 'vitest';
import { binomialDistribution, mendelianCross, parseScienceSimulator } from './scienceSimulator';

describe('science simulator models', () => {
  it('allows only versioned built-in models', () => {
    expect(parseScienceSimulator({version:1,kind:'binomial'})).toBe('binomial');
    expect(parseScienceSimulator({version:1,kind:'mendelian'})).toBe('mendelian');
    for (const v of [null, [], {version:2,kind:'binomial'}, {version:1,kind:'arbitrary'}]) expect(parseScienceSimulator(v)).toBeNull();
  });
  it('normalizes the finite distribution, including endpoints', () => {
    expect(binomialDistribution(2,0.5)).toEqual([0.25,0.5,0.25]);
    expect(binomialDistribution(3,0)).toEqual([1,0,0,0]);
    expect(binomialDistribution(3,1)).toEqual([0,0,0,1]);
    expect(binomialDistribution(12,0.3).reduce((a,b)=>a+b,0)).toBeCloseTo(1,12);
    expect(binomialDistribution(13,0.5)).toEqual([]);
    expect(binomialDistribution(2,NaN)).toEqual([]);
  });
  it('computes genotypes without assuming phenotypic dominance', () => {
    expect(mendelianCross('Aa','Aa').counts).toEqual({AA:1,Aa:2,aa:1});
    expect(mendelianCross('AA','aa').counts).toEqual({AA:0,Aa:4,aa:0});
    expect(mendelianCross('aa','aa').counts).toEqual({AA:0,Aa:0,aa:4});
    expect(mendelianCross('aa','AA').cells).toEqual(['Aa','Aa','Aa','Aa']);
  });
});
