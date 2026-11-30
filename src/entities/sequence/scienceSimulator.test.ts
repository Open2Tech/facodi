import { describe, expect, it } from 'vitest';
import { binomialDistribution, mendelianCross, parseScienceSimulator, constantAcceleration, harmonicMotion } from './scienceSimulator';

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

describe('physics models', () => {
  it('recognizes the two new kinds', () => {
    expect(parseScienceSimulator({version:1,kind:'kinematics'})).toBe('kinematics');
    expect(parseScienceSimulator({version:1,kind:'harmonic'})).toBe('harmonic');
  });
  it('computes constant acceleration, uniform motion and reversal', () => {
    expect(constantAcceleration(2,3,4)).toEqual({position:32,velocity:14});
    expect(constantAcceleration(-2,0,4)).toEqual({position:-8,velocity:-2});
    expect(constantAcceleration(2,-1,4)).toEqual({position:0,velocity:-2});
  });
  it('computes phase and period in ideal harmonic motion', () => {
    expect(harmonicMotion(2,0.5,0).position).toBe(2);
    expect(harmonicMotion(2,0.5,0.5).position).toBeCloseTo(0);
    expect(harmonicMotion(2,0.5,0.5).velocity).toBeCloseTo(-2*Math.PI);
    expect(harmonicMotion(2,0.5,1).position).toBeCloseTo(-2);
    expect(harmonicMotion(2,0.5,1).period).toBe(2);
  });
});
