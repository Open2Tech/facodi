import {useQuery,useMutation,useQueryClient} from '@tanstack/react-query';
import {listLabProgress,changeLabProgress} from '@/entities/sequence/labProgress.api';
import {summarizeLabProgress} from '@/entities/sequence/labProgress';
import type {LabKind} from '@/entities/sequence/labCatalog';

export function useLabChallengeProgress(userId?:string){
  const client=useQueryClient();
  const key=['facodi','lab-challenge-progress',userId??''];
  const query=useQuery({
    queryKey:key,
    enabled:!!userId,
    staleTime:30_000,
    queryFn:({signal})=>listLabProgress(userId!,signal),
  });
  const change=useMutation({
    mutationFn:({kind,id,completed}:{kind:LabKind;id:string;completed:boolean})=>changeLabProgress(userId,kind,id,completed),
    onSuccess:async()=>{await client.invalidateQueries({queryKey:key,exact:true});},
  });
  return {query,change,summary:summarizeLabProgress(query.data??[])};
}
