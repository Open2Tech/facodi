import { describe, expect, it } from 'vitest';
import { parseSimulator, quadraticSamples, vectorSum, populationSamples, linearTransform } from './simulator';

describe('sequence simulators', () => {
  it('accepts only versioned built-in models', () => {
    expect(parseSimulator({version:1,kind:'quadratic'})).toBe('quadratic');
    expect(parseSimulator({version:1,kind:'vector_sum'})).toBe('vector_sum');
    expect(parseSimulator({version:1,kind:'population'})).toBe('population');
    expect(parseSimulator({version:1,kind:'linear_transform'})).toBe('linear_transform');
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

describe('population and linear transformation', () => {
  it('starts both curves at 50 and keeps logistic growth below carrying capacity', () => {
    const models = populationSamples(0.2,300);
    expect(models.exponential[0]).toEqual([0,50]);
    expect(models.logistic[0][1]).toBeCloseTo(50);
    expect(models.logistic[40][1]).toBeLessThan(300);
    expect(models.exponential[40][1]).toBeCloseTo(50*Math.exp(4));
    expect(populationSamples(0,100).logistic.every(([,y])=>y===50)).toBe(true);
  });
  it('maps unit square corners and detects orientation reversal and collapse', () => {
    expect(linearTransform(1,0,0,1)).toEqual({determinant:1,corners:[[0,0],[1,0],[1,1],[0,1]]});
    expect(linearTransform(0,1,1,0).determinant).toBe(-1);
    expect(linearTransform(1,2,2,4).determinant).toBe(0);
  });
});
