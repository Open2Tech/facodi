import { CountProgressTrack } from '@/components/ui/CountProgressTrack';
import * as stylex from '@stylexjs/stylex';
import { spacing } from '@/shared/design/constants.stylex';
import { PageState } from '@/components/layout/PageState';
import { DashboardSectionHeading } from './DashboardSectionHeading';
import {Link} from 'react-router-dom';
import {ArrowRight,FlaskConical} from 'lucide-react';
import {useTranslation} from 'react-i18next';
import {useAuth} from '@/features/auth/useAuth';
import {useLabChallengeProgress} from '@/features/sequences/useLabChallengeProgress';
import {recommendLabs} from '@/entities/sequence/labRecommendations';
import {LAB_MODELS} from '@/entities/sequence/labCatalog';

const trackStyles = stylex.create({ track: { marginTop: spacing.xs } });

export function LabProgressOverview(){
  const {t}=useTranslation();
  const {user,loading}=useAuth();
  const userId=!loading&&!user?.is_anonymous?user?.id:undefined;
  const {query,summary}=useLabChallengeProgress(userId);
  if(!userId)return null;
  const started=summary.models.filter(model=>model.completed>0);
  const recommendations=recommendLabs(summary);
  return <section aria-labelledby="dashboard-lab-progress" className="mt-8 border border-input bg-card p-5">
    <DashboardSectionHeading id="dashboard-lab-progress" title={t('labChallenges.overviewTitle')} icon={FlaskConical} accent="cyan"
      aside={<Link to="/labs" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold underline underline-offset-4">{t('labChallenges.overviewOpen')}<ArrowRight className="h-4 w-4" aria-hidden="true"/></Link>} />
    <p className="mt-2 text-sm text-muted-foreground">{t('labChallenges.overviewDescription')}</p>
    {query.isError?<PageState compact description={t('labChallenges.savedLoadFailed')} retry={()=>void query.refetch()}/>:query.isPending?<PageState compact loading/>:<>
      <p className="mt-4 font-semibold">{t('labChallenges.overviewCount',{completed:summary.completed,total:summary.total})}</p>
      <CountProgressTrack label={t('labChallenges.overviewTitle')} xstyle={trackStyles.track} total={summary.total} completed={summary.completed} valueText={t('labChallenges.overviewCount',{completed:summary.completed,total:summary.total})}/>
      <p className="mt-2 text-sm text-muted-foreground">{t('labChallenges.overviewModels',{finished:summary.finished,total:summary.models.length})}</p>
      {recommendations.length>0&&<div className="mt-5 border-t border-input pt-4">
        <h3 className="font-semibold">{t('labChallenges.recommendTitle')}</h3>
        <p className="mt-1 text-xs text-muted-foreground">{t('labChallenges.recommendDescription')}</p>
        <ul className="mt-3 grid gap-2 sm:grid-cols-3">
          {recommendations.map(item=><li key={item.kind}>
            <Link to={'/labs?model='+item.kind} className="flex h-full min-h-11 flex-col gap-1 border border-input p-3 text-sm hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
              <span className="font-semibold">{t(LAB_MODELS[item.kind].title)}</span>
              <span className="text-xs text-muted-foreground">{t(item.reason==='continue'?'labChallenges.recommendContinue':'labChallenges.recommendRelated',{completed:item.completed,total:item.total,area:t('labs.areas.'+LAB_MODELS[item.kind].area)})}</span>
            </Link>
          </li>)}
        </ul>
      </div>}
      {started.length?<ul className="mt-3 divide-y divide-input">{started.map(model=><li key={model.kind}>
        <Link to={'/labs?model='+model.kind} className="flex min-h-11 flex-wrap items-center justify-between gap-2 py-2 text-sm font-medium hover:underline">
          <span>{t(LAB_MODELS[model.kind].title)}</span><span className="font-mono tabular-nums">{model.completed}/{model.total}</span>
        </Link>
      </li>)}</ul>:<p className="mt-3 text-sm text-muted-foreground">{t('labChallenges.overviewEmpty')}</p>}
    </>}
  </section>;
}
