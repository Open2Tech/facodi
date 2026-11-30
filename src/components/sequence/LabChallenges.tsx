import {useId,useState} from 'react';
import {useTranslation} from 'react-i18next';
import {labChallenges} from '@/entities/sequence/labChallenges';
import type {LabKind} from '@/entities/sequence/labCatalog';

export function LabChallenges({kind}:{kind:LabKind}){
  const {t}=useTranslation();
  const id=useId();
  const challenges=labChallenges(kind);
  const [answers,setAnswers]=useState<Record<string,string>>({});
  const [checked,setChecked]=useState<Record<string,string>>({});
  if(!challenges.length)return null;
  const correct=challenges.filter(c=>checked[c.id]===c.correct).length;
  return <section aria-labelledby={id+'-title'} className="my-6 min-w-0 space-y-4 rounded-md border border-input bg-card p-4 sm:p-5">
    <h2 id={id+'-title'} className="text-xl font-semibold">{t('labChallenges.title')}</h2>
    <p className="text-sm text-muted-foreground">{t('labChallenges.intro')}</p>
    <p className="text-sm font-medium" aria-live="polite">{t('labChallenges.progress',{correct,total:challenges.length})}</p>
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
      </fieldset>;
    })}
    <button type="button" onClick={()=>{setAnswers({});setChecked({});}} disabled={!Object.keys(answers).length} className="min-h-11 border border-input px-3 text-sm font-semibold hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">{t('labChallenges.reset')}</button>
    <p className="text-xs text-muted-foreground">{t('labChallenges.notice')}</p>
  </section>;
}
