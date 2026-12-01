import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useAuth } from '@/features/auth/useAuth';
import { useCurricularProgress, useSaveCurricularProgress } from '@/features/courses/queries/useCurricularProgress';
import { confirmedCurricularModules, curricularModuleContexts, resolveCurricularModuleContext, type CurricularModuleUnit, type CurricularProgressModule } from '@/entities/course/curricularProgress';
import { moduleInUnitPath, unitPath } from '@/entities/course/course.paths';
import { PageState } from '@/components/layout/PageState';
import { CurricularCompletionButton } from './CurricularCompletionButton';

type Context = ReturnType<typeof curricularModuleContexts>[number];

function ConfirmedModuleProgress({ module, context, userId }: {
  module: CurricularProgressModule; context: Context; userId: string;
}) {
  const { t } = useTranslation();
  const query = useCurricularProgress(userId, context.courseSlug);
  const save = useSaveCurricularProgress(userId, context.courseSlug);
  if (query.isPending) return <PageState compact loading />;
  if (query.isError) return <PageState compact description={t('ifesProgress.loadError')} retry={() => void query.refetch()} />;
  const confirmed = confirmedCurricularModules(context.unitSlug, [module], query.data ?? [])[0];
  if (!confirmed) return null;
  return <section aria-labelledby="module-curricular-progress" className="mt-6 border border-input border-t-4 border-t-brand-mint bg-card p-4 sm:p-5">
    <h2 id="module-curricular-progress" className="text-xl font-semibold tracking-tight">{t('curricularProgress.title')}</h2>
    <p className="mt-2 text-sm text-muted-foreground">{t('ifesProgress.generalDisclaimer')}</p>
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
      <Link to={unitPath(context.courseSlug, context.unitSlug)} className="min-w-0 break-words font-semibold underline underline-offset-4">{context.title}</Link>
      <CurricularCompletionButton title={module.title} completed={confirmed.completed} disabled={save.isPending} working={save.isPending}
        onToggle={() => save.mutate({ moduleId: module.id, completed: !confirmed.completed }, {
          onSuccess: () => toast.success(t('ifesProgress.saved')),
          onError: () => toast.error(t('ifesProgress.saveError')),
        })} />
    </div>
  </section>;
}

/** No v2 requests for guests, unconfigured units, or ambiguous navigation. */
export function ModuleCurricularProgress({ module, units }: {
  module: CurricularProgressModule; units: readonly CurricularModuleUnit[];
}) {
  const { t } = useTranslation();
  const location = useLocation();
  const { user, loading } = useAuth();
  if (loading || !user || user.is_anonymous) return null;
  const contexts = curricularModuleContexts(units);
  if (!contexts.length) return null;
  const context = resolveCurricularModuleContext(contexts, location.search);
  if (context) return <ConfirmedModuleProgress key={JSON.stringify([user.id, context.courseSlug, context.unitSlug])} module={module} context={context} userId={user.id} />;
  return <section aria-labelledby="module-curricular-progress-context" className="mt-6 border border-input bg-card p-4 sm:p-5">
    <h2 id="module-curricular-progress-context" className="text-lg font-semibold">{t('curricularProgress.chooseContext')}</h2>
    <ul className="mt-3 flex flex-wrap gap-3">
      {contexts.map(item => <li key={JSON.stringify([item.courseSlug,item.unitSlug])}>
        <Link className="inline-flex min-h-11 items-center gap-2 border border-input px-3 py-2 text-sm font-semibold underline underline-offset-4"
          to={moduleInUnitPath(module.slug,item.courseSlug,item.unitSlug)} state={location.state}>{item.title}</Link>
      </li>)}
    </ul>
  </section>;
}
