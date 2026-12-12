import { PageState } from '@/components/layout/PageState';
import { DashboardSectionHeading } from '@/components/dashboard/DashboardSectionHeading';
import { useMemo, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, NotebookPen } from 'lucide-react';
import { useNotebook } from '@/features/notes/useNotebook';
import { noteOpenHref, type StudyNote } from '@/entities/notes/notes';
import { GuestImport, NotebookStorage } from './NotebookStorage';

const LIMIT = 5;

/** Resources the learner has annotated, most recently edited first. */
export function NotebookOverview() {
  const { t, i18n } = useTranslation();
  const { all, ready, isGuest, failed, retry } = useNotebook();
  const groups = useMemo(() => {
    const byResource = new Map<string, StudyNote[]>();
    for (const note of all) byResource.set(note.resourceId, [...(byResource.get(note.resourceId) ?? []), note]);
    return [...byResource.values()]
      .map(notes => {
        const latest = notes.reduce((a, b) => (a.updatedAt > b.updatedAt ? a : b));
        return { latest, count: notes.length };
      })
      .sort((a, b) => b.latest.updatedAt.localeCompare(a.latest.updatedAt));
  }, [all]);
  const date = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium' });

  return <section aria-labelledby="dashboard-notebook" className="mt-8">
    <DashboardSectionHeading id="dashboard-notebook" title={t('notes.overviewTitle')} icon={NotebookPen} accent="sun" aside={<>{ready && all.length > 0 && <p className="font-mono text-xs tabular-nums text-muted-foreground">{t('notes.overviewTotals', { notes: t('notes.count', { count: all.length }), resources: t('notes.resourceCount', { count: groups.length }) })}</p>}</>} />
    {failed ? <PageState compact description={t('notes.loadFailed')} retry={() => void retry()} />
      : !ready ? <PageState compact loading />
      : !groups.length ? <PageState compact description={t('notes.overviewEmpty')} action={<Link to="/resources?type=video" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold underline underline-offset-4">{t('notes.overviewBrowse')}<ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>} />
        : <ul className="divide-y divide-input border-b border-input">
          {groups.slice(0, LIMIT).map(({ latest, count }) => <li key={latest.resourceId}>
            <OptionalLink to={noteOpenHref(latest)} className="group flex items-center gap-4 py-4 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-3">
              <span className="min-w-0 flex-1">
                <span className="block [overflow-wrap:anywhere] font-semibold decoration-2 underline-offset-4 group-hover:underline">{latest.resourceTitle || t('notes.resourceUnavailable')}</span>
                <span className="mt-1 block [overflow-wrap:anywhere] text-sm text-muted-foreground">{t('notes.overviewLatest', { title: latest.title })}</span>
              </span>
              <span className="hidden min-w-0 max-w-[40%] shrink-0 text-right text-xs text-muted-foreground [overflow-wrap:anywhere] sm:block">
                <span className="block font-mono tabular-nums text-foreground">{t('notes.count', { count })}</span>
                <time dateTime={latest.updatedAt}>{date.format(new Date(latest.updatedAt))}</time>
              </span>
              {noteOpenHref(latest) && <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />}
            </OptionalLink>
          </li>)}
        </ul>}
    {groups.length > 0 && <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
      {groups.length > LIMIT && <span className="text-muted-foreground">{t('notes.overviewMore', { count: groups.length - LIMIT })}</span>}
      <Link to="/my/notes" className="inline-flex items-center gap-2 font-semibold underline underline-offset-4">{t('notebookPage.openAll')}<ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
    </p>}
    <div className="mt-4 space-y-3"><NotebookStorage isGuest={isGuest} /><GuestImport /></div>
  </section>;
}

/** Notes on a resource the catalogue no longer shows stay listed, without a dead link. */
function OptionalLink({ to, className, children }: { to: string | null; className: string; children: ReactNode }) {
  return to ? <Link to={to} className={className}>{children}</Link> : <div className="flex items-center gap-4 py-4 sm:px-3">{children}</div>;
}
