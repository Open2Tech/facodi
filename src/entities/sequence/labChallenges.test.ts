import {describe,expect,it} from 'vitest';
import {LAB_KINDS} from './labCatalog';
import {labChallenges} from './labChallenges';
import {bubbleSortFrames,insertionSortFrames,searchFrames} from './computingSimulator';
import {quadraticSamples,vectorSum,linearTransform,populationSamples} from './simulator';
import {binomialDistribution,mendelianCross,constantAcceleration,harmonicMotion} from './scienceSimulator';
import {eulerDecay,riemannSquare,squareDerivative} from './calculusSimulator';
import {conditionalProbability,seriesCircuit,firstLaw,descriptiveStats,idealGas,marketEquilibrium,breakEven} from './appliedSimulator';
import pt from '@/i18n/locales/pt.json';
import en from '@/i18n/locales/en.json';
import es from '@/i18n/locales/es.json';
import fr from '@/i18n/locales/fr.json';

describe('formative lab challenges',()=>{
  it('uses unique ids, valid answers and complete localized content',()=>{
    const all=LAB_KINDS.flatMap(kind=>labChallenges(kind));
    expect(all).toHaveLength(24);
    expect(LAB_KINDS.every(kind=>labChallenges(kind).length>0)).toBe(true);
    expect(new Set(all.map(c=>c.id)).size).toBe(all.length);
    for(const c of all){
      expect(new Set(c.options).size).toBe(c.options.length);
      expect(c.options).toContain(c.correct);
      for(const locale of [pt,en,es,fr]){
        const questions=locale.labChallenges.questions as Record<string,{prompt:string;task:string;options:Record<string,string>;explanation:string;hint:string}>;
        const q=questions[c.id];
        expect(q.prompt).toBeTruthy();
        expect(q.task).toBeTruthy();
        expect(q.explanation).toBeTruthy();
        expect(q.hint).toBeTruthy();
        for(const option of c.options)expect(q.options[option]).toBeTruthy();
      }
    }
  });
  it('matches the actual simulation outputs',()=>{
    const last=<T,>(items:T[])=>items[items.length-1];
    const vector=[2,4,6,8,10,12,14,16];
    const almost=[2,1,3,4,5,6];
    const answers=Object.fromEntries(LAB_KINDS.flatMap(k=>labChallenges(k)).map(c=>[c.id,c.correct]));
    expect(answers.bubbleSorted).toBe(String(last(bubbleSortFrames([1,2,3,4,5,6])).comparisons));
    expect(answers.bubbleReverse).toBe(String(last(bubbleSortFrames([6,5,4,3,2,1])).swaps));
    expect(answers.searchLast).toBe(String(last(searchFrames(vector,16,'binary')).comparisons));
    expect(answers.searchMissing).toBe(String(last(searchFrames(vector,9,'binary')).comparisons));
    expect(last(insertionSortFrames(almost)).comparisons).toBeLessThan(last(bubbleSortFrames(almost)).comparisons);
    expect(answers.sortNearly).toBe('insertion');
    expect(last(insertionSortFrames(almost)).swaps).toBe(last(bubbleSortFrames(almost)).swaps);
    expect(answers.sortSwaps).toBe('equal');
  });
});

describe('scientific challenge answers',()=>{
  it('derives all scientific and management answers from the same functions used by the labs',()=>{
    const answers=Object.fromEntries(LAB_KINDS.flatMap(kind=>labChallenges(kind)).map(c=>[c.id,c.correct]));
    const derived={
      quadraticVertex:quadraticSamples(1,1,3).find(([x])=>x===1)?.[1],
      vectorLength:vectorSum(2,1,1,3).magnitude,
      linearDet:linearTransform(1,1,1,1).determinant,
      derivativeSlope:squareDerivative(1.5,0.05)?.exact,
      eulerEnd:eulerDecay(2)[2].approximation,
      riemannMid:riemannSquare(2,'midpoint')!.approximation*4,
      motionVelocity:constantAcceleration(2,-1,2).velocity,
      harmonicPeriod:harmonicMotion(2,0.5,1).period,
      energyChange:firstLaw(300,-100)?.deltaU,
      seriesResistance:seriesCircuit(12,10,20)?.resistance,
      statsMedian:descriptiveStats([10,20,30,40,100])?.median,
      binomialOne:binomialDistribution(2,0.5)[1]*100,
      bayesPosterior:Math.round(conditionalProbability(50,80,20)!.posterior!*100),
      breakEvenUnits:breakEven(600,20,10,80)?.minimumUnits,
      marketShortage:marketEquilibrium(100,20,40)?.excessDemand,
      gasRatio:Math.round(100*idealGas(1,300,40)!.pressure/idealGas(1,300,20)!.pressure),
      mendelianRecessive:mendelianCross('Aa','Aa').counts.aa*25,
      populationZero:populationSamples(0,300).logistic[40][1],
    };
    expect(Object.keys(derived)).toHaveLength(18);
    for(const [id,value] of Object.entries(derived))expect(Number(answers[id]),id).toBeCloseTo(value!,8);
  });
});
