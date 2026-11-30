import {useQuery,useMutation,useQueryClient} from '@tanstack/react-query';
import {supabase} from '@/shared/api/supabase/supabaseClient';
import {getSupabaseErrorMessage} from '@/shared/api/supabase/supabaseErrors';
import {labChallenges} from '@/entities/sequence/labChallenges';
import {summarizeLabProgress} from '@/entities/sequence/labProgress';
import type {LabKind} from '@/entities/sequence/labCatalog';

/** Bind each request to its intended session, not a subsequent sign-in. */
async function authorization(userId:string){
  const {data,error}=await supabase.auth.getSession();
  const session=data.session;
  if(error||!session||session.user.id!==userId||session.user.is_anonymous)throw new Error('lab_progress_session_changed');
  return 'Bearer '+session.access_token;
}

export function useLabChallengeProgress(userId?:string){
  const client=useQueryClient();
  const key=['facodi','lab-challenge-progress',userId??''];
  const query=useQuery({
    queryKey:key,
    enabled:!!userId,
    staleTime:30_000,
    queryFn:async({signal})=>{
      const auth=await authorization(userId!);
      const {data,error}=await supabase.from('lab_challenge_progress').select('model_kind,challenge_id,completed_at').eq('user_id',userId!).setHeader('Authorization',auth).abortSignal(signal);
      if(error)throw new Error(getSupabaseErrorMessage(error));
      return data??[];
    },
  });
  const change=useMutation({
    mutationFn:async({kind,id,completed}:{kind:LabKind;id:string;completed:boolean})=>{
      if(!userId||!labChallenges(kind).some(challenge=>challenge.id===id))throw new Error('lab_progress_invalid_challenge');
      const auth=await authorization(userId);
      const request=completed
        ?supabase.from('lab_challenge_progress').upsert({model_kind:kind,challenge_id:id},{onConflict:'user_id,model_kind,challenge_id',ignoreDuplicates:true})
        :supabase.from('lab_challenge_progress').delete().eq('user_id',userId).eq('model_kind',kind).eq('challenge_id',id);
      const {error}=await request.setHeader('Authorization',auth);
      if(error)throw new Error(getSupabaseErrorMessage(error));
    },
    onSuccess:async()=>{await client.invalidateQueries({queryKey:key,exact:true});},
  });
  return {query,change,summary:summarizeLabProgress(query.data??[])};
}
