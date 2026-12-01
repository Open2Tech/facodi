import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useAuth } from '@/features/auth/useAuth';
import { useCurricularProgress, useSaveCurricularProgress } from '@/features/courses/queries/useCurricularProgress';
import { confirmedCurricularModules, type CurricularProgressModule } from '@/entities/course/curricularProgress';
import { SequenceProgress } from '@/components/sequence/SequenceProgress';
import { PageState } from '@/components/layout/PageState';
import { CurricularCompletionButton } from './CurricularCompletionButton';
import { moduleInUnitPath } from '@/entities/course/course.paths';

export function UnitCurricularProgress({ courseSlug, unitSlug, modules }: {
  courseSlug: string; unitSlug: string; modules: readonly CurricularProgressModule[];
}) {
  const { t } = useTranslation();
  const { user, loading } = useAuth();
  const userId = !loading && user && !user.is_anonymous ? user.id : undefined;
  const query = useCurricularProgress(userId, courseSlug);
  const save = useSaveCurricularProgress(userId, courseSlug);
  if (!userId || !modules.length) return null;
  if (query.isPending) return <PageState compact loading />;
  if (query.isError) return <PageState compact description={t('ifesProgress.loadError')} retry={() => void query.refetch()} />;
  const confirmed = confirmedCurricularModules(unitSlug, modules, query.data ?? []);
  if (!confirmed.length) return null;
  return <section aria-labelledby="unit-curricular-progress-heading" className="mt-6 border border-input border-t-4 border-t-brand-mint bg-card p-4 sm:p-5">
    <h2 id="unit-curricular-progress-heading" className="text-xl font-semibold tracking-tight">{t('curricularProgress.title')}</h2>
    <p className="mt-2 text-sm text-muted-foreground">{t('ifesProgress.generalDisclaimer')}</p>
    <SequenceProgress className="mt-4 max-w-xl" completed={confirmed.filter(row => row.completed).length} total={confirmed.length} label={t('curricularProgress.title')} />
    <ul className="mt-4 divide-y divide-input">
      {confirmed.map(module => <li key={module.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
        <Link to={moduleInUnitPath(module.slug, courseSlug, unitSlug)} className="min-w-0 break-words font-semibold underline underline-offset-4">{module.title}</Link>
        <CurricularCompletionButton title={module.title} completed={module.completed}
          disabled={save.isPending} working={save.isPending && save.variables?.moduleId === module.id}
          onToggle={() => save.mutate({ moduleId: module.id, completed: !module.completed }, {
            onSuccess: () => toast.success(t('ifesProgress.saved')),
            onError: () => toast.error(t('ifesProgress.saveError')),
          })} />
      </li>)}
    </ul>
  </section>;
}
