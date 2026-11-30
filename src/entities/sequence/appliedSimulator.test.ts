import {describe,expect,it} from 'vitest';
import {parseAppliedSimulator,conditionalProbability,seriesCircuit,firstLaw,descriptiveStats,idealGas,IDEAL_GAS_R,marketEquilibrium,breakEven} from './appliedSimulator';

describe('applied simulator models',()=>{
  it('allowlists supported models',()=>{
    expect(parseAppliedSimulator({version:1,kind:'bayes'})).toBe('bayes');
    expect(parseAppliedSimulator({version:1,kind:'series_circuit'})).toBe('series_circuit');
    expect(parseAppliedSimulator({version:1,kind:'first_law'})).toBe('first_law');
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

describe('first law of thermodynamics',()=>{
  it('conserves energy with signed transfers for a closed system',()=>{
    expect(firstLaw(300,100)).toEqual({heat:300,work:100,deltaU:200});
    expect(firstLaw(-200,100)?.deltaU).toBe(-300);
    expect(firstLaw(0,-200)?.deltaU).toBe(200);
    expect(firstLaw(150,150)?.deltaU).toBe(0);
    expect(firstLaw(0,0)?.deltaU).toBe(0);
    expect(firstLaw(Infinity,0)).toBeNull();
    expect(firstLaw(0,1001)).toBeNull();
  });
});

describe('descriptive statistics',()=>{
  it('computes population dispersion and median without mutating observations',()=>{
    const values=[50,20,40,30,10];
    const result=descriptiveStats(values)!;
    expect(result).toMatchObject({sorted:[10,20,30,40,50],mean:30,median:30,range:40,variance:200});
    expect(result.standardDeviation).toBeCloseTo(Math.sqrt(200));
    expect(values).toEqual([50,20,40,30,10]);
    expect(descriptiveStats([10,20,30,40,100])?.mean).toBe(40);
    expect(descriptiveStats([10,20,30,40,100])?.median).toBe(30);
    expect(descriptiveStats([20,20,20,20,20])?.standardDeviation).toBe(0);
    for(const bad of [[],[1,2,3,4,101],[1,2,3,4,NaN],[1,2,3,4,-1]]) expect(descriptiveStats(bad)).toBeNull();
  });
});

describe('ideal gas',()=>{
  it('computes absolute pressure in kPa and preserves proportionalities',()=>{
    const p=idealGas(1,300,20)!.pressure;
    expect(p).toBeCloseTo(124.71694);
    expect(idealGas(2,300,20)!.pressure).toBeCloseTo(2*p);
    expect(idealGas(1,600,20)!.pressure).toBeCloseTo(2*p);
    expect(idealGas(1,300,40)!.pressure).toBeCloseTo(p/2);
    expect(p*20).toBeCloseTo(IDEAL_GAS_R*300);
    for(const args of [[0,300,20],[1,0,20],[1,300,0],[1,Infinity,20],[3.1,300,20]]) expect(idealGas(args[0],args[1],args[2])).toBeNull();
  });
});

describe('market equilibrium',()=>{
  it('finds the intersection and distinguishes shortage and surplus',()=>{
    expect(marketEquilibrium(100,20,60)).toEqual({equilibriumPrice:60,equilibriumQuantity:40,demand:40,supply:40,excessDemand:0});
    expect(marketEquilibrium(100,20,40)?.excessDemand).toBe(40);
    expect(marketEquilibrium(100,20,80)?.excessDemand).toBe(-40);
    expect(marketEquilibrium(60,40,120)?.demand).toBe(0);
    expect(marketEquilibrium(120,40,0)?.supply).toBe(0);
    expect(marketEquilibrium(120,20,60)?.equilibriumPrice).toBe(70);
    expect(marketEquilibrium(100,40,60)?.equilibriumQuantity).toBe(30);
    for(const args of [[50,20,60],[100,-1,60],[100,20,121],[100,Infinity,60]]) expect(marketEquilibrium(args[0],args[1],args[2])).toBeNull();
  });
});

describe('operating break-even',()=>{
  it('calculates contribution, profit and whole-unit threshold',()=>{
    expect(breakEven(600,20,10,80)).toEqual({contribution:10,revenue:1600,totalCost:1400,profit:200,threshold:60,minimumUnits:60});
    expect(breakEven(600,20,10,60)?.profit).toBe(0);
    expect(breakEven(600,20,10,0)?.profit).toBe(-600);
    expect(breakEven(100,20,5,6)?.minimumUnits).toBe(7);
    expect(breakEven(100,20,5,6)?.profit).toBe(-10);
    expect(breakEven(100,20,5,7)?.profit).toBe(5);
    expect(breakEven(600,10,10,80)?.threshold).toBeNull();
    expect(breakEven(600,5,10,80)?.minimumUnits).toBeNull();
    expect(breakEven(2000,10,5,200)?.minimumUnits).toBe(400);
    for(const args of [[0,20,10,80],[600,0,10,80],[600,20,-1,80],[600,20,10,201],[600,20,10,NaN],[600,20,10,0.5]])expect(breakEven(args[0],args[1],args[2],args[3])).toBeNull();
  });
});
