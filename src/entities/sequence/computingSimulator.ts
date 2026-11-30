export type ComputingSimulatorKind = 'bubble_sort' | 'search_algorithms' | 'sort_comparison';
export function parseComputingSimulator(value: unknown): ComputingSimulatorKind | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const data = value as Record<string,unknown>;
  return data.version===1 && (data.kind==='bubble_sort' || data.kind==='search_algorithms' || data.kind==='sort_comparison') ? data.kind : null;
}

export type SortFrame = { values: number[]; compared: [number,number] | null; swapped: boolean; comparisons: number; swaps: number; done: boolean };
/** Stable bubble sort with early exit, one snapshot per comparison, bounded to eight values. */
export function bubbleSortFrames(input: readonly number[]): SortFrame[] {
  if (input.length<2 || input.length>8 || !input.every(v=>Number.isInteger(v) && v>=1 && v<=9)) return [];
  const values=[...input];
  const frames:SortFrame[]=[{values:[...values],compared:null,swapped:false,comparisons:0,swaps:0,done:false}];
  let comparisons=0,swaps=0;
  for(let end=values.length-1;end>0;end--){
    let changed=false;
    for(let i=0;i<end;i++){
      comparisons++;
      const swapped=values[i]>values[i+1];
      if(swapped){[values[i],values[i+1]]=[values[i+1],values[i]];swaps++;changed=true;}
      frames.push({values:[...values],compared:[i,i+1],swapped,comparisons,swaps,done:false});
    }
    if(!changed)break;
  }
  frames.push({values:[...values],compared:null,swapped:false,comparisons,swaps,done:true});
  return frames;
}

export type SearchFrame = {low:number; high:number; probe:number|null; comparisons:number; result:number|null; done:boolean};
/** One probe per inspected array element; both methods receive identical sorted unique values. */
export function searchFrames(values:readonly number[],target:number,method:'linear'|'binary'):SearchFrame[] {
  if(values.length<1||values.length>32||!Number.isInteger(target)||target<0||target>100||
    !values.every((v,i)=>Number.isInteger(v)&&v>=0&&v<=100&&(i===0||v>values[i-1]))||
    (method!=='linear'&&method!=='binary'))return [];
  let low=0,high=values.length-1,comparisons=0;
  const frames:SearchFrame[]=[{low,high,probe:null,comparisons,result:null,done:false}];
  while(low<=high){
    const probe=method==='binary'?Math.floor((low+high)/2):low;
    comparisons++;
    const match=values[probe]===target;
    frames.push({low,high,probe,comparisons,result:match?probe:null,done:match});
    if(match)return frames;
    if(method==='binary'&&values[probe]>target)high=probe-1;
    else low=probe+1;
  }
  frames.push({low,high,probe:null,comparisons,result:null,done:true});
  return frames;
}

/** Stable insertion sort using adjacent swaps, so its counts are directly comparable to bubble sort. */
export function insertionSortFrames(input:readonly number[]):SortFrame[] {
  if(input.length<2||input.length>8||!input.every(v=>Number.isInteger(v)&&v>=1&&v<=9))return [];
  const values=[...input];
  const frames:SortFrame[]=[{values:[...values],compared:null,swapped:false,comparisons:0,swaps:0,done:false}];
  let comparisons=0,swaps=0;
  for(let i=1;i<values.length;i++){
    for(let j=i;j>0;j--){
      comparisons++;
      const swapped=values[j-1]>values[j];
      if(swapped){[values[j-1],values[j]]=[values[j],values[j-1]];swaps++;}
      frames.push({values:[...values],compared:[j-1,j],swapped,comparisons,swaps,done:false});
      if(!swapped)break;
    }
  }
  frames.push({values:[...values],compared:null,swapped:false,comparisons,swaps,done:true});
  return frames;
}
