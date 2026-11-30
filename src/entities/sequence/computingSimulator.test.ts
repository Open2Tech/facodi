import {describe,expect,it} from 'vitest';
import {bubbleSortFrames,parseComputingSimulator,searchFrames} from './computingSimulator';

const lastFrame=(values:readonly number[])=>{const frames=bubbleSortFrames(values);return frames[frames.length-1];};

describe('bubble sort trace',()=>{
  it('sorts without modifying the source and records every comparison',()=>{
    const source=[6,3,8,2,5,1];
    const frames=bubbleSortFrames(source);
    expect(source).toEqual([6,3,8,2,5,1]);
    expect(frames[0].values).toEqual(source);
    expect(frames[1]).toMatchObject({values:[3,6,8,2,5,1],compared:[0,1],comparisons:1,swaps:1,swapped:true});
    const last=frames[frames.length-1];
    expect(last).toMatchObject({values:[1,2,3,5,6,8],done:true});
    expect(frames.length).toBe(last.comparisons+2);
  });
  it('uses early exit and handles duplicates',()=>{
    expect(lastFrame([1,2,3,4,5,6])).toMatchObject({comparisons:5,swaps:0,done:true});
    expect(lastFrame([6,5,4,3,2,1])).toMatchObject({comparisons:15,swaps:15,done:true});
    expect(lastFrame([2,1,2,1])?.values).toEqual([1,1,2,2]);
    for(const bad of [[],[1],[1,NaN],[0,2],[1,10],Array(9).fill(1)])expect(bubbleSortFrames(bad)).toEqual([]);
    expect(parseComputingSimulator({version:1,kind:'bubble_sort'})).toBe('bubble_sort');
    expect(parseComputingSimulator({version:2,kind:'bubble_sort'})).toBeNull();
  });
});

describe('search comparison',()=>{
  const values=[2,4,6,8,10,12,14,16];
  const final=(target:number,method:'linear'|'binary')=>{const f=searchFrames(values,target,method);return f[f.length-1];};
  it('finds equal results, counts probes and narrows binary search',()=>{
    expect(final(16,'linear')).toMatchObject({result:7,comparisons:8,done:true});
    expect(final(16,'binary')).toMatchObject({result:7,comparisons:4,done:true});
    expect(final(8,'binary')).toMatchObject({result:3,comparisons:1,done:true});
    expect(final(9,'linear')).toMatchObject({result:null,comparisons:8,done:true});
    expect(final(9,'binary')).toMatchObject({result:null,comparisons:3,done:true});
    expect(searchFrames(values,16,'binary')[2]).toMatchObject({low:4,high:7,probe:5});
    expect(searchFrames([2,1],1,'binary')).toEqual([]);
    expect(searchFrames([1,1],1,'linear')).toEqual([]);
    expect(searchFrames(values,NaN,'linear')).toEqual([]);
  });
});
