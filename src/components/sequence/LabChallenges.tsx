import {useId,useState} from 'react';
import {Link,useLocation} from 'react-router-dom';
import {useTranslation} from 'react-i18next';
import {useLabChallengeProgress} from '@/features/sequences/useLabChallengeProgress';
import {labChallenges} from '@/entities/sequence/labChallenges';
import type {LabKind} from '@/entities/sequence/labCatalog';

export function LabChallenges({kind,userId}:{kind:LabKind;userId?:string}){
  const {t}=useTranslation();
  const location=useLocation();
  const id=useId();
  const challenges=labChallenges(kind);
  const [answers,setAnswers]=useState<Record<string,string>>({});
  const [checked,setChecked]=useState<Record<string,string>>({});
  const progress=useLabChallengeProgress(userId);
  const saved=progress.summary.byKind.get(kind);
  if(!challenges.length)return null;
  const correct=challenges.filter(c=>checked[c.id]===c.correct).length;
  return <section aria-labelledby={id+'-title'} className="my-6 min-w-0 space-y-4 rounded-md border border-input bg-card p-4 sm:p-5">
    <h2 id={id+'-title'} className="text-xl font-semibold">{t('labChallenges.title')}</h2>
    <p className="text-sm text-muted-foreground">{t('labChallenges.intro')}</p>
    <p className="text-sm font-medium" aria-live="polite">{t('labChallenges.progress',{correct,total:challenges.length})}</p>
    {userId&&<div className="space-y-2 border border-input p-3 text-sm">
      {progress.query.isError?<div role="alert"><p>{t('labChallenges.savedLoadFailed')}</p><button type="button" className="min-h-11 underline" onClick={()=>void progress.query.refetch()}>{t('common.retry')}</button></div>:progress.query.isPending?<p>{t('common.loading')}</p>:<p aria-live="polite">{t('labChallenges.savedCount',{count:saved?.size??0,total:challenges.length})}</p>}
      <p className="text-muted-foreground">{t('labChallenges.savedNotice')}</p>
      {progress.change.isError&&<p role="alert">{t('labChallenges.savedChangeFailed')}</p>}
    </div>}
    {challenges.map((challenge,index)=>{
      const answer=answers[challenge.id];
      const result=checked[challenge.id];
      const base='labChallenges.questions.'+challenge.id;
      return <fieldset key={challenge.id} className="min-w-0 space-y-3 border border-input p-3">
        <legend className="px-1 text-sm font-semibold">{index+1}. {t(base+'.prompt')}</legend>
        <p className="text-sm text-muted-foreground">{t(base+'.task')}</p>
        <div className="space-y-2">
          {challenge.options.map(option=><label key={option} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-sm border border-input px-3 py-2 text-sm focus-within:ring-2 focus-within:ring-ring">
            <input type="radio" name={id+'-'+challenge.id} value={option} checked={answer===option} onChange={()=>{setAnswers(old=>({...old,[challenge.id]:option}));setChecked(old=>{const next={...old};delete next[challenge.id];return next;});}} className="h-4 w-4 shrink-0 accent-primary"/>
            <span>{t(base+'.options.'+option)}</span>
          </label>)}
        </div>
        <button type="button" disabled={!answer||result===answer} onClick={()=>{if(challenge.options.includes(answer))setChecked(old=>({...old,[challenge.id]:answer}));}} className="min-h-11 rounded-sm border border-input px-3 text-sm font-semibold hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">{t('labChallenges.check')}</button>
        {result!==undefined&&<p role="status" className="text-sm"><strong>{t(result===challenge.correct?'labChallenges.correct':'labChallenges.retry')}</strong> {t(base+(result===challenge.correct?'.explanation':'.hint'))}</p>}
        {userId&&progress.query.isSuccess&&!progress.query.isError&&(saved?.has(challenge.id)||result===challenge.correct)&&<div className="flex flex-wrap items-center gap-2 text-sm">
          {saved?.has(challenge.id)?<><span className="font-medium">{t('labChallenges.saved')}</span><button type="button" disabled={progress.change.isPending} onClick={()=>progress.change.mutate({kind,id:challenge.id,completed:false})} className="min-h-11 underline underline-offset-4 disabled:opacity-50">{t('labChallenges.removeSaved')}</button></>:<button type="button" disabled={progress.change.isPending} onClick={()=>progress.change.mutate({kind,id:challenge.id,completed:true})} className="min-h-11 rounded-sm border border-input bg-primary px-3 text-sm font-semibold text-primary-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">{t('labChallenges.saveCompletion')}</button>}
        </div>}
      </fieldset>;
    })}
    <button type="button" onClick={()=>{setAnswers({});setChecked({});}} disabled={!Object.keys(answers).length} className="min-h-11 border border-input px-3 text-sm font-semibold hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">{t('labChallenges.reset')}</button>
    <p className="text-xs text-muted-foreground">{t(userId?'labChallenges.localNotice':'labChallenges.notice')}</p>
    {!userId&&<Link to={'/login?next='+encodeURIComponent(location.pathname+location.search+location.hash)} state={location.state} className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4">{t('labChallenges.signInToSave')}</Link>}
  </section>;
}
