import {describe,expect,it} from 'vitest';
import {recommendLabs} from './labRecommendations';
import {summarizeLabProgress} from './labProgress';
import {LAB_KINDS} from './labCatalog';
import {labChallenges} from './labChallenges';

const row=(model_kind:string,challenge_id:string)=>({model_kind,challenge_id,completed_at:'2026-11-30T00:00:00Z'});

describe('private practice recommendations',()=>{
  it('resumes unfinished models first and suggests related unstarted labs only',()=>{
    const result=recommendLabs(summarizeLabProgress([row('bubble_sort','bubbleSorted'),row('first_law','energyChange')]));
    expect(result[0]).toEqual({kind:'bubble_sort',reason:'continue',completed:1,total:2});
    expect(result).toHaveLength(3);
    expect(result.slice(1).every(item=>item.reason==='related'&&item.completed===0)).toBe(true);
    expect(result.some(item=>item.kind==='first_law')).toBe(false);
  });
  it('does not infer preferences from empty or invalid rows',()=>{
    expect(recommendLabs(summarizeLabProgress([]))).toEqual([]);
    expect(recommendLabs(summarizeLabProgress([row('quadratic','searchLast')]))).toEqual([]);
  });
  it('suggests only relevant catalogue models and avoids arbitrary cross-discipline jumps',()=>{
    expect(recommendLabs(summarizeLabProgress([row('break_even','breakEvenUnits')]))).toEqual([]);
    const result=recommendLabs(summarizeLabProgress([row('search_algorithms','searchLast'),row('search_algorithms','searchMissing')]));
    expect(result.map(item=>item.kind)).toEqual(['sort_comparison','bubble_sort']);
    expect(result.every(item=>item.reason==='related')).toBe(true);
  });
  it('stops recommending after all challenges are complete',()=>{
    const rows=LAB_KINDS.flatMap(kind=>labChallenges(kind).map(challenge=>row(kind,challenge.id)));
    expect(recommendLabs(summarizeLabProgress(rows))).toEqual([]);
  });
});
