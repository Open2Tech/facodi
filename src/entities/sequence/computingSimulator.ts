export type ComputingSimulatorKind = 'bubble_sort';
export function parseComputingSimulator(value: unknown): ComputingSimulatorKind | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const data = value as Record<string,unknown>;
  return data.version===1 && data.kind==='bubble_sort' ? data.kind : null;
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
