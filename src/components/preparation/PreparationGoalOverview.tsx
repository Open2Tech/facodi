import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight, CalendarDays, Target } from 'lucide-react';
import { PageState } from '@/components/layout/PageState';
import { usePreparationGoal } from '@/features/preparation/usePreparationGoal';

export function PreparationGoalOverview() {
  const { t, i18n } = useTranslation();
  const goal = usePreparationGoal();
  if (!goal.signedIn) return null;
  return <section id="dashboard-preparation" aria-labelledby="dashboard-preparation-title" className="mt-8 border border-foreground bg-primary px-5 py-5 text-brand-ink">
    <div className="flex items-start gap-4">
      <span className="grid size-11 shrink-0 place-items-center border border-brand-ink bg-brand-paper" aria-hidden="true"><Target className="size-5" /></span>
      <div className="min-w-0 flex-1">
        <h2 id="dashboard-preparation-title" className="text-xl font-semibold">{t('preparationGoal.dashboardTitle')}</h2>
        {goal.isError ? <p className="mt-2 text-sm">{goal.error.message}</p>
          : goal.isPending ? <PageState compact loading />
          : !goal.data ? <p className="mt-2 max-w-prose text-sm text-brand-ink/85">{t('preparationGoal.dashboardEmpty')}</p>
          : <>
            <p className="mt-2 font-semibold">{goal.data.targetLabel}</p>
            <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm">
              <div className="flex items-center gap-2"><dt className="sr-only">{t('preparationGoal.weeklyTime')}</dt><dd><span className="font-mono tabular-nums">{goal.data.weeklyMinutes}</span> {t('preparationGoal.minutesPerWeek')}</dd></div>
              {goal.data.targetDate && <div className="flex items-center gap-2"><CalendarDays className="size-4" aria-hidden="true" /><dt className="sr-only">{t('preparationGoal.targetDate')}</dt><dd>{new Date(`${goal.data.targetDate}T12:00:00`).toLocaleDateString(i18n.language)}</dd></div>}
            </dl>
          </>}
      </div>
      <Link to="/prepara" aria-label={t('preparationGoal.edit')} className="grid size-11 shrink-0 place-items-center border border-brand-ink hover:bg-brand-ink hover:text-primary">
        <ArrowUpRight className="size-5" aria-hidden="true" />
      </Link>
    </div>
  </section>;
}
