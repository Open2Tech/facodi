import {describe,expect,it} from 'vitest';
import {summarizeLabProgress} from './labProgress';

describe('private lab progress summary',()=>{
  const row=(model_kind:string,challenge_id:string)=>({model_kind,challenge_id,completed_at:'2026-11-30T00:00:00Z'});
  it('counts valid unique milestones only',()=>{
    const result=summarizeLabProgress([row('bubble_sort','bubbleSorted'),row('bubble_sort','bubbleSorted'),row('bubble_sort','searchLast'),row('constructor','unknown'),row('first_law','energyChange')]);
    expect(result.completed).toBe(2);
    expect(result.total).toBe(24);
    expect(result.finished).toBe(1);
    expect(result.models.find(model=>model.kind==='bubble_sort')).toEqual({kind:'bubble_sort',total:2,completed:1});
    expect(result.byKind.get('first_law')).toEqual(new Set(['energyChange']));
  });
  it('distinguishes no saved milestones from completed models',()=>{
    expect(summarizeLabProgress([])).toMatchObject({completed:0,total:24,finished:0});
  });
});
