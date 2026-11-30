import {Link} from 'react-router-dom';
import {ArrowRight,FlaskConical} from 'lucide-react';
import {useTranslation} from 'react-i18next';
import {useAuth} from '@/features/auth/useAuth';
import {useLabChallengeProgress} from '@/features/sequences/useLabChallengeProgress';
import {LAB_MODELS} from '@/entities/sequence/labCatalog';

export function LabProgressOverview(){
  const {t}=useTranslation();
  const {user,loading}=useAuth();
  const userId=!loading&&!user?.is_anonymous?user?.id:undefined;
  const {query,summary}=useLabChallengeProgress(userId);
  if(!userId)return null;
  const started=summary.models.filter(model=>model.completed>0);
  return <section aria-labelledby="dashboard-lab-progress" className="mt-8 border border-input bg-card p-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 id="dashboard-lab-progress" className="flex items-center gap-2 text-xl font-semibold"><FlaskConical className="h-5 w-5 shrink-0" aria-hidden="true"/>{t('labChallenges.overviewTitle')}</h2>
      <Link to="/labs" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold underline underline-offset-4">{t('labChallenges.overviewOpen')}<ArrowRight className="h-4 w-4" aria-hidden="true"/></Link>
    </div>
    <p className="mt-2 text-sm text-muted-foreground">{t('labChallenges.overviewDescription')}</p>
    {query.isError?<div role="alert" className="mt-3 text-sm"><p>{t('labChallenges.savedLoadFailed')}</p><button type="button" className="min-h-11 underline" onClick={()=>void query.refetch()}>{t('common.retry')}</button></div>:query.isPending?<p className="mt-3 text-sm">{t('common.loading')}</p>:<>
      <p className="mt-4 font-semibold">{t('labChallenges.overviewCount',{completed:summary.completed,total:summary.total})}</p>
      <progress aria-label={t('labChallenges.overviewTitle')} className="mt-2 h-2.5 w-full accent-primary" max={summary.total} value={summary.completed}/>
      <p className="mt-2 text-sm text-muted-foreground">{t('labChallenges.overviewModels',{finished:summary.finished,total:summary.models.length})}</p>
      {started.length?<ul className="mt-3 divide-y divide-input">{started.map(model=><li key={model.kind}>
        <Link to={'/labs?model='+model.kind} className="flex min-h-11 flex-wrap items-center justify-between gap-2 py-2 text-sm font-medium hover:underline">
          <span>{t(LAB_MODELS[model.kind].title)}</span><span className="font-mono tabular-nums">{model.completed}/{model.total}</span>
        </Link>
      </li>)}</ul>:<p className="mt-3 text-sm text-muted-foreground">{t('labChallenges.overviewEmpty')}</p>}
    </>}
  </section>;
}
