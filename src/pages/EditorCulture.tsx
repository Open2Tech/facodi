import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, ClipboardCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PageState } from '@/components/layout/PageState';
import { Pagination } from '@/components/course/Pagination';
import { CultureWithdrawalForm } from '@/components/editorial/CultureWithdrawalForm';
import { CultureReleaseForm } from '@/components/editorial/CultureReleaseForm';
import { StatusBadge } from '@/components/editorial/StatusBadge';
import { cultureInfo, culturePublicationState, cultureSourceEvidence, readCultureParams } from '@/entities/course/culture';
import { cultureWithdrawalSnapshot } from '@/entities/course/cultureWithdrawal';
import { cultureReviewSnapshot } from '@/entities/course/cultureRelease';
import { useAuth } from '@/features/auth/useAuth';
import { canAccessFacodiRoute } from '@/entities/facodi/access';
import { useCultureReview, useCultureRelease, useCultureWithdrawal } from '@/features/courses/queries/useCourses';
import { CulturePathReview } from '@/features/sequences/CulturePathReview';
import { safeExternalUrl } from '@/shared/lib/navigation';

export default function EditorCulture() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const { page } = readCultureParams(params);
  const pathsView = params.get('view') === 'paths';
  const query = useCultureReview(page, !pathsView);
  const { user, role } = useAuth();
  const reviewerId = user && !user.is_anonymous && canAccessFacodiRoute(role, 'editor') ? user.id : null;
  const release = useCultureRelease();
  const withdraw = useCultureWithdrawal();
  const [selected, setSelected] = useState<{ id: string; reviewerId: string; page: number; action: 'release' | 'withdraw' } | null>(null);
  const [completed, setCompleted] = useState<{ reviewerId: string; title: string; id: string; action: 'release' | 'withdraw' } | null>(null);
  return <div className="min-w-0 space-y-6">
    <Link to="/editor" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold underline underline-offset-4"><ArrowLeft className="size-4" aria-hidden="true" />{t('editor.heading')}</Link>
    <header className="border-t-4 border-t-brand-cyan pt-6">
      <p className="mb-3 inline-flex items-center gap-2 border border-foreground bg-brand-cyan px-3 py-1 font-mono text-xs font-semibold uppercase text-brand-ink"><ClipboardCheck className="size-4" aria-hidden="true" />{t('culture.partnership')}</p>
      <h1 className="text-3xl font-semibold tracking-tight sm:text-5xl">{t('culture.review.title')}</h1>
      <p className="mt-4 max-w-prose text-muted-foreground">{t('culture.review.description')}</p>
    </header>
    <nav aria-label={t('culture.paths.navigation')} className="flex flex-wrap gap-2">
      <Button asChild variant={pathsView ? 'outline' : 'default'} className="min-h-11"><Link to="/editor/culture" aria-current={!pathsView ? 'page' : undefined}>{t('culture.pathReview.videos')}</Link></Button>
      <Button asChild variant={pathsView ? 'default' : 'outline'} className="min-h-11"><Link to="/editor/culture?view=paths" aria-current={pathsView ? 'page' : undefined}>{t('culture.paths.title')}</Link></Button>
    </nav>
    {pathsView ? reviewerId ? <CulturePathReview key={reviewerId} reviewerId={reviewerId} /> : <PageState title={t('common.error')} /> : <>
    <aside className="border border-foreground border-l-4 border-l-brand-mint p-5">
      <h2 className="text-lg font-semibold">{t('culture.review.checklist')}</h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-muted-foreground">
        {(['identity','rights','audience','framing','fallback'] as const).map(key => <li key={key}>{t('culture.review.' + key)}</li>)}
      </ul>
      <p className="mt-4 text-sm font-semibold">{t('culture.review.noAutoApproval')}</p>
    </aside>
    {completed && completed.reviewerId === reviewerId && <p role="status" className="border border-input p-3 text-sm font-semibold">{t(completed.action === 'release' ? 'culture.decision.completed' : 'culture.withdrawal.completed')} {completed.title}</p>}
    {query.isPending ? <PageState loading /> : query.error ? <PageState level="h2" title={t('common.error')} retry={() => void query.refetch()} /> :
      <>
        <p role="status" className="font-mono text-sm text-muted-foreground">{t('catalog.results', { count: query.data.total })}</p>
        {!query.data.items.length ? <PageState level="h2" title={t('editor.empty')} description={t('editor.emptyDescription')} /> :
        <ul className="grid gap-4 lg:grid-cols-2">
          {query.data.items.map(item => {
            const info = cultureInfo(item.metadata);
            const pilot = item.metadata && typeof item.metadata === 'object' && !Array.isArray(item.metadata)
              && item.metadata.culture && typeof item.metadata.culture === 'object' && !Array.isArray(item.metadata.culture)
              && item.metadata.culture.batch === 'culture-pilot-v1';
            const sources = item.external_sources.filter(row => row.metadata && typeof row.metadata === 'object' && !Array.isArray(row.metadata) && row.metadata.origin === 'tube-o2'
              && (!pilot || row.metadata.culture_batch === 'culture-pilot-v1'));
            const source = sources.length === 1 ? sources[0] : undefined;
            const snapshot = cultureReviewSnapshot(item, reviewerId);
            const withdrawalSnapshot = cultureWithdrawalSnapshot(item, reviewerId);
            const evidence = cultureSourceEvidence(source?.metadata);
            const canonical = item.youtube_videos;
            const publicationState = culturePublicationState(item, canonical);
            const original = safeExternalUrl(item.source_url);
            const editParams = new URLSearchParams({ kind: 'learning_objects', type: 'video', search: item.title });
            return <li key={item.id} className="flex min-w-0 flex-col gap-3 border border-input p-5">
              <div className="flex flex-wrap gap-2"><StatusBadge status={item.status} label={t('states.' + item.status, { defaultValue: item.status })} />
                <span className="border border-foreground px-2 py-1 font-mono text-xs">{t(evidence.observed ? 'culture.review.observed' : 'culture.review.pending')}</span></div>
              <h2 className="break-words text-lg font-semibold">{item.title}</h2>
              {info?.theme && <p className="text-xs font-mono uppercase text-muted-foreground">{t('culture.theme.' + info.theme)}</p>}
              {evidence.title && <p className="break-words text-sm"><strong>{t('culture.review.observedTitle')}:</strong> {evidence.title}</p>}
              {evidence.author && <p className="break-words text-sm"><strong>{t('culture.review.observedAuthor')}:</strong> {evidence.author}</p>}
              <div className="space-y-2 border border-input p-3 text-sm">
                <p className="font-medium">{t('culture.release.title')}</p>
                <p className="break-words">{t('culture.release.videoStatus')}: {canonical.length === 1 ? canonical[0].status : t('culture.release.unknown')}</p>
                <p className={publicationState === 'partial' || publicationState === 'identityMismatch' ? 'font-semibold text-destructive' : 'text-muted-foreground'}>{t('culture.release.state.' + publicationState)}</p>
              </div>
              {pilot && publicationState === 'draft' && <p className="border border-input p-3 text-sm font-medium">{t(snapshot ? 'culture.review.eligible' : 'culture.review.ineligible')}</p>}
              {evidence.rights ? <div className="space-y-2 border border-input p-3 text-sm">
                <a className="inline-flex min-h-11 items-center gap-1 font-semibold underline underline-offset-4" href={evidence.rights.url} target="_blank" rel="noopener noreferrer">{t('culture.release.rightsSource')}: {evidence.rights.license}<ArrowUpRight className="size-4 shrink-0" aria-hidden="true" /></a>
                <p className="break-words">{evidence.rights.attribution}</p>
                {evidence.rights.conditions && <p className="break-words text-muted-foreground">{evidence.rights.conditions}</p>}
              </div> : <p className="text-sm text-muted-foreground">{t('culture.release.rightsPending')}{evidence.license ? ' · ' + evidence.license : ''}</p>}
              {evidence.sourceNotes && <p className="break-words text-sm text-muted-foreground">{evidence.sourceNotes}</p>}
              <div className="flex flex-wrap gap-3 text-sm">
                {original && <a className="inline-flex min-h-11 items-center gap-1 underline underline-offset-4" href={original} target="_blank" rel="noopener noreferrer">{t('culture.review.original')}<ArrowUpRight className="size-4" aria-hidden="true" /></a>}
                {evidence.publisher && <a className="inline-flex min-h-11 items-center gap-1 underline underline-offset-4" href={evidence.publisher} target="_blank" rel="noopener noreferrer">{t('culture.review.publisher')}<ArrowUpRight className="size-4" aria-hidden="true" /></a>}
                {evidence.additional && <a className="inline-flex min-h-11 items-center gap-1 underline underline-offset-4" href={evidence.additional} target="_blank" rel="noopener noreferrer">{t('culture.review.additional')}<ArrowUpRight className="size-4" aria-hidden="true" /></a>}
              </div>
              {pilot && !item.published ? snapshot && reviewerId && !(completed?.id === item.id && completed.reviewerId === reviewerId && completed.action === 'release') ? (
                selected?.id === item.id && selected.reviewerId === reviewerId && selected.page === page && selected.action === 'release'
                  ? <CultureReleaseForm snapshot={snapshot} title={item.title}
                      onCancel={() => { setSelected(null); void query.refetch(); }}
                      onRelease={async payload => {
                        await release.mutateAsync(payload);
                        setCompleted({ reviewerId, title: item.title, id: item.id, action: 'release' });
                        setSelected(null);
                      }} />
                  : <Button className="mt-auto min-h-11 whitespace-normal" disabled={release.isPending || withdraw.isPending || query.isFetching}
                      onClick={() => { setSelected({ id: item.id, reviewerId, page, action: 'release' }); }}>{t('culture.decision.title')}</Button>
              ) : null : pilot ? withdrawalSnapshot && reviewerId && !(completed?.id === item.id && completed.reviewerId === reviewerId && completed.action === 'withdraw') ? (
                selected?.id === item.id && selected.reviewerId === reviewerId && selected.page === page && selected.action === 'withdraw'
                  ? <CultureWithdrawalForm snapshot={withdrawalSnapshot} title={item.title}
                      onCancel={() => { setSelected(null); void query.refetch(); }}
                      onWithdraw={async payload => {
                        await withdraw.mutateAsync(payload);
                        setCompleted({ reviewerId, title: item.title, id: item.id, action: 'withdraw' });
                        setSelected(null);
                      }} />
                  : <Button variant="outline" className="mt-auto min-h-11 whitespace-normal"
                      disabled={release.isPending || withdraw.isPending || query.isFetching}
                      onClick={() => setSelected({ id: item.id, reviewerId, page, action: 'withdraw' })}>{t('culture.withdrawal.title')}</Button>
              ) : null : <Button asChild variant="outline" className="mt-auto min-h-11 justify-between whitespace-normal"><Link to={'/editor?' + editParams.toString()}>{t('culture.review.existingEditor')}<ArrowUpRight className="size-4 shrink-0" aria-hidden="true" /></Link></Button>}
            </li>;
          })}
        </ul>}
        <Pagination page={page} total={query.data.total} onChange={value => { setSelected(null); setParams({ page: String(value) }); }} />
      </>}
    </>}
  </div>;
}
