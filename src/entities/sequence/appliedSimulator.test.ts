import {describe,expect,it} from 'vitest';
import {parseAppliedSimulator,conditionalProbability,seriesCircuit} from './appliedSimulator';

describe('applied simulator models',()=>{
  it('allowlists supported models',()=>{
    expect(parseAppliedSimulator({version:1,kind:'bayes'})).toBe('bayes');
    expect(parseAppliedSimulator({version:1,kind:'series_circuit'})).toBe('series_circuit');
    for(const v of [null,[],{version:2,kind:'bayes'},{version:1,kind:'eval'}]) expect(parseAppliedSimulator(v)).toBeNull();
  });
  it('computes total and conditional probability including an impossible conditioning event',()=>{
    const result=conditionalProbability(20,80,10)!;
    expect(result.both).toBeCloseTo(.16);
    expect(result.total).toBeCloseTo(.24);
    expect(result.posterior).toBeCloseTo(2/3);
    expect(conditionalProbability(0,80,10)?.posterior).toBe(0);
    expect(conditionalProbability(100,80,10)?.posterior).toBe(1);
    expect(conditionalProbability(20,0,0)?.posterior).toBeNull();
    expect(conditionalProbability(-1,80,10)).toBeNull();
  });
  it('conserves voltage in an ideal series model and handles zero voltage',()=>{
    const result=seriesCircuit(12,10,20)!;
    expect(result).toMatchObject({resistance:30,current:.4,v1:4,v2:8});
    expect(result.power).toBeCloseTo(4.8);
    expect(result.v1+result.v2).toBeCloseTo(12);
    expect(seriesCircuit(0,10,20)?.current).toBe(0);
    expect(seriesCircuit(12,0,0)).toBeNull();
    expect(seriesCircuit(12,-10,20)).toBeNull();
  });
});
