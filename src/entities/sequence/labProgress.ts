import {LAB_KINDS,isLabKind,type LabKind} from './labCatalog';
import {labChallenges} from './labChallenges';

export type LabProgressRow={model_kind:string;challenge_id:string;completed_at:string};

export function summarizeLabProgress(rows:readonly LabProgressRow[]){
  const byKind=new Map<LabKind,Set<string>>();
  const allowed=new Map(LAB_KINDS.map(kind=>[kind,new Set(labChallenges(kind).map(challenge=>challenge.id))]));
  for(const row of rows){
    if(!isLabKind(row.model_kind)||!allowed.get(row.model_kind)?.has(row.challenge_id))continue;
    const ids=byKind.get(row.model_kind)??new Set<string>();
    ids.add(row.challenge_id);
    byKind.set(row.model_kind,ids);
  }
  const models=LAB_KINDS.map(kind=>({kind,total:allowed.get(kind)!.size,completed:byKind.get(kind)?.size??0}));
  return {byKind,models,completed:models.reduce((sum,m)=>sum+m.completed,0),total:models.reduce((sum,m)=>sum+m.total,0),finished:models.filter(m=>m.total>0&&m.completed===m.total).length};
}
