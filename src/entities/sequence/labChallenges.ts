import type {LabKind} from './labCatalog';

type Challenge = {id:string; options:readonly string[]; correct:string};
/** Stable IDs and authored options; no grades, account data or remote evaluation. */
export const LAB_CHALLENGES:Partial<Record<LabKind,readonly Challenge[]>>={
  bubble_sort:[
    {id:'bubbleSorted',options:['5','15','0'],correct:'5'},
    {id:'bubbleReverse',options:['5','10','15'],correct:'15'},
  ],
  search_algorithms:[
    {id:'searchLast',options:['4','8','1'],correct:'4'},
    {id:'searchMissing',options:['3','4','8'],correct:'3'},
  ],
  sort_comparison:[
    {id:'sortNearly',options:['bubble','insertion','equal'],correct:'insertion'},
    {id:'sortSwaps',options:['bubble','insertion','equal'],correct:'equal'},
  ],
};
export function labChallenges(kind:LabKind):readonly Challenge[]{
  return Object.prototype.hasOwnProperty.call(LAB_CHALLENGES,kind)?LAB_CHALLENGES[kind]??[]:[];
}
