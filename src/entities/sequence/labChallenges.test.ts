import {describe,expect,it} from 'vitest';
import {LAB_KINDS} from './labCatalog';
import {labChallenges} from './labChallenges';
import {bubbleSortFrames,insertionSortFrames,searchFrames} from './computingSimulator';
import pt from '@/i18n/locales/pt.json';
import en from '@/i18n/locales/en.json';
import es from '@/i18n/locales/es.json';
import fr from '@/i18n/locales/fr.json';

describe('formative lab challenges',()=>{
  it('uses unique ids, valid answers and complete localized content',()=>{
    const all=LAB_KINDS.flatMap(kind=>labChallenges(kind));
    expect(all).toHaveLength(6);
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
