import {LAB_MODELS,type LabKind,type LabArea} from './labCatalog';
import type {summarizeLabProgress} from './labProgress';

type Recommendation={kind:LabKind;reason:'continue'|'related';completed:number;total:number};

/** Deterministic suggestions using only the learner's explicitly saved milestones. */
export function recommendLabs(summary:ReturnType<typeof summarizeLabProgress>):Recommendation[]{
  if(!summary.completed)return [];
  const activity=new Map<LabArea,number>();
  for(const model of summary.models){
    if(model.completed<=0)continue;
    const area=LAB_MODELS[model.kind].area;
    activity.set(area,(activity.get(area)??0)+model.completed);
  }
  const partial=summary.models.filter(model=>model.completed>0&&model.completed<model.total)
    .map(model=>({...model,reason:'continue' as const}));
  const related=summary.models.filter(model=>model.total>0&&model.completed===0&&activity.has(LAB_MODELS[model.kind].area))
    .sort((a,b)=>(activity.get(LAB_MODELS[b.kind].area)??0)-(activity.get(LAB_MODELS[a.kind].area)??0))
    .map(model=>({...model,reason:'related' as const}));
  return [...partial,...related].slice(0,3);
}
