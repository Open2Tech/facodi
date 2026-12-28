import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SchoolEditorialReview } from '@/components/course/SchoolEditorialReview';
import { CurricularEditorialReview } from '@/components/course/CurricularEditorialReview';
import { Link } from 'react-router-dom';
import { ArrowRight, ClipboardCheck, ExternalLink, RefreshCcw } from 'lucide-react';
import {
  ifesReviewDecisions, type IfesEditorialIssue as Issue, type IfesReviewDecision as Decision,
} from '@/entities/course/ifesEditorialReview.schema';
import {
  useIfesCourseQuality, useIfesResourceLinks, useIfesReviewQueue, useRecordIfesReview,
} from '@/features/courses/queries/useIfesEditorialReview';
import { useAuth } from '@/features/auth/useAuth';
import { canAccessFacodiRoute } from '@/entities/facodi/access';
import { safeExternalUrl } from '@/shared/lib/navigation';
import { Button } from '@/components/ui/button';
import { BackLink } from '@/components/layout/BackLink';
import { PageState } from '@/components/layout/PageState';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import * as stylex from '@stylexjs/stylex';
import { spacing } from '@/shared/design/constants.stylex';
import { NativeSelect } from '@/components/ui/native-select';

const actionStyles = stylex.create({
  afterSummary: { marginTop: spacing.sm },
});

const COURSE = 'IFES-CAR-ADM-INT-2026';
const COURSE_SLUG = 'ifes-cariacica-administracao-integrado-2026';
const PAGE_SIZE = 20;
const KNOWN_KINDS = new Set(['study_module', 'editorial_playlist', 'creator_video', 'study_guide', 'external_reading', 'curriculum_discrepancy']);

function resourceHref(item: Issue): string | null {
  const suffix = item.issue_key.split(':').slice(2).join(':');
  if (item.issue_kind === 'curriculum_discrepancy') return `/courses/${COURSE_SLUG}`;
  if (item.issue_kind === 'study_module' || item.issue_kind === 'study_guide' ||
      item.issue_kind === 'editorial_playlist') {
    return suffix ? `/resources/${encodeURIComponent(suffix)}` : null;
  }
  if (item.issue_kind === 'creator_video') {
    return suffix && /^[a-zA-Z0-9_-]{11}$/.test(suffix) ? `/resources/youtube-${suffix}` : null;
  }
  return null;
}

function IfesCourseQuality({ userId }: { userId: string }) {
  const { t } = useTranslation();
  const queue = useIfesReviewQueue(userId, COURSE);
  const quality = useIfesCourseQuality(userId, COURSE);
  const kindLabel = (kind: string) => KNOWN_KINDS.has(kind) ? t(`ifesQuality.kinds.${kind}`) : kind;
  const [kind, setKind] = useState('all');
  const [status, setStatus] = useState('pending');
  const [year, setYear] = useState('all');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Issue | null>(null);
  const [decision, setDecision] = useState<Decision>('revision_required');
  const [note, setNote] = useState('');
  const review = useRecordIfesReview(userId);

  const all = useMemo(() => queue.data ?? [], [queue.data]);
  const filtered = useMemo(() => all.filter(item =>
    (kind === 'all' || item.issue_kind === kind) &&
    (year === 'all' || item.school_year === Number(year)) &&
    (status === 'all' || (status === 'pending' ? !item.latest_editorial_decision :
      item.latest_editorial_decision === status))
  ), [all, kind, status, year]);
  const maxPage = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const visible = filtered.slice((Math.min(page, maxPage) - 1) * PAGE_SIZE, Math.min(page, maxPage) * PAGE_SIZE);
  const targetIds = visible.map(item => item.target_object_id);
  const targets = useIfesResourceLinks(userId, targetIds);
  const kinds = [...new Set(all.map(item => item.issue_kind))];
  const stats = quality.isSuccess ? quality.data : undefined;
  const activePage = Math.min(page, maxPage);
  const currentTarget = selected && queue.isSuccess ? queue.data.find(item => item.issue_key === selected.issue_key) : undefined;
  const confirmationCurrent = !!selected && !!currentTarget && !queue.isFetching &&
    currentTarget.target_object_id === selected.target_object_id &&
    currentTarget.last_reviewed_at === selected.last_reviewed_at &&
    currentTarget.latest_editorial_decision === selected.latest_editorial_decision;

  function changeFilters(set: (value: string) => void, value: string) {
    set(value);
    setPage(1);
  }

  return <div>
    <BackLink to="/editor">{t('ifesQuality.back')}</BackLink>
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0 max-w-3xl">
        <p className="font-mono text-xs uppercase tracking-wider text-muted-foreground">{t('ifesQuality.eyebrow')}</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight [overflow-wrap:anywhere] sm:text-4xl">{t('ifesQuality.title')}</h1>
        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{t('ifesQuality.intro')}</p>
      </div>
      <Button type="button" layout="contextual" variant="outline" disabled={queue.isFetching || quality.isFetching || review.isPending} onClick={() => {
        void queue.refetch(); void quality.refetch();
      }}><RefreshCcw className="h-4 w-4" aria-hidden="true" /> {t('ifesQuality.refresh')}</Button>
    </header>

    <div className="mt-8 grid gap-3 sm:grid-cols-3" aria-label={t('ifesQuality.indicators')}>
      {[
        [t('ifesQuality.stats.queue'), queue.isSuccess ? all.length : '—'],
        [t('ifesQuality.stats.pending'), queue.isSuccess ? all.filter(item => !item.latest_editorial_decision).length : '—'],
        [t('ifesQuality.stats.sources'), stats?.source_pages_recheck ?? '—'],
      ].map(([label, value]) => <div key={label} className="border border-input p-5">
        <p className="font-mono text-2xl font-semibold tabular-nums">{value}</p>
        <p className="mt-1 text-sm text-muted-foreground">{label}</p>
      </div>)}
    </div>

    <section className="mt-9" aria-labelledby="ifes-queue-heading">
      <h2 id="ifes-queue-heading" className="text-2xl font-semibold">{t('ifesQuality.queueTitle')}</h2>
      <div className="mt-5 grid gap-4 sm:grid-cols-3">
        <label className="min-w-0 space-y-1 text-sm font-medium">{t('ifesQuality.filters.kind')}
          <NativeSelect value={kind} onChange={e => changeFilters(setKind, e.target.value)}>
            <option value="all">{t('ifesQuality.filters.allKinds')}</option>
            {kinds.map(value => <option key={value} value={value}>{kindLabel(value)}</option>)}
          </NativeSelect>
        </label>
        <label className="min-w-0 space-y-1 text-sm font-medium">{t('ifesQuality.filters.status')}
          <NativeSelect value={status} onChange={e => changeFilters(setStatus, e.target.value)}>
            <option value="pending">{t('ifesQuality.filters.pending')}</option>
            <option value="all">{t('ifesQuality.filters.allStatuses')}</option>
            {ifesReviewDecisions.map(value => <option key={value} value={value}>{t(`ifesQuality.decisions.${value}.label`)}</option>)}
          </NativeSelect>
        </label>
        <label className="min-w-0 space-y-1 text-sm font-medium">{t('ifesQuality.filters.year')}
          <NativeSelect value={year} onChange={e => changeFilters(setYear, e.target.value)}>
            <option value="all">{t('ifesQuality.filters.allYears')}</option>
            {[1, 2, 3].map(value => <option key={value} value={value}>{t('ifesQuality.year', { value })}</option>)}
          </NativeSelect>
        </label>
      </div>

      {queue.isPending && <p role="status" className="mt-6 text-sm">{t('ifesQuality.loading')}</p>}
      {queue.error && <div role="alert" className="mt-6 border border-destructive p-5 text-sm">
        {t('ifesQuality.error')}
        <Button layout="contextual" variant="outline" xstyle={actionStyles.afterSummary} type="button" onClick={() => void queue.refetch()}>{t('common.retry')}</Button>
      </div>}
      {queue.isSuccess && <p className="mt-5 font-mono text-xs text-muted-foreground" aria-live="polite">
        {t('ifesQuality.count', { count: filtered.length, page: activePage, pages: maxPage })}
      </p>}

      {queue.isSuccess && <ul className="mt-3 divide-y divide-input border-y border-input">
        {visible.map(item => {
          const target = targets.data?.get(item.target_object_id);
          const href = resourceHref(item) ?? (target?.slug ? `/resources/${encodeURIComponent(target.slug)}` : null);
          const originalSource = item.issue_kind === 'external_reading' ? safeExternalUrl(target?.source_url) : null;
          return <li key={item.issue_key} className="py-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <p className="font-mono text-xs uppercase text-muted-foreground">
                {kindLabel(item.issue_kind)}{item.school_year ? ` · ${t('ifesQuality.year', { value: item.school_year })}` : ''}
                {' · '}{t(item.latest_editorial_decision ? 'ifesQuality.reviewed' : 'ifesQuality.pending')}
              </p>
              <h3 className="mt-2 text-lg font-semibold [overflow-wrap:anywhere]">{item.item_title}</h3>
              {item.verification_scope && <p className="mt-2 text-xs text-muted-foreground">{item.verification_scope}</p>}
              {item.description && <p className="mt-2 max-w-prose text-sm text-muted-foreground">{item.description}</p>}
              {item.latest_editorial_note && <blockquote className="mt-3 border-l-2 border-input pl-3 text-sm">
                {t('ifesQuality.previousReview', { note: item.latest_editorial_note })}
              </blockquote>}
              {href && <Link to={href} className="mt-3 inline-flex items-center gap-1 text-sm font-semibold underline underline-offset-4">
                {t('ifesQuality.openResource')} <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>}
              {originalSource && <a href={originalSource} target="_blank" rel="noopener noreferrer" className="ml-4 mt-3 inline-flex items-center gap-1 text-sm font-semibold underline underline-offset-4">{t('ifesQuality.originalSource')} <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" /></a>}
            </div>
            <Button layout="contextual" variant="outline" disabled={review.isPending || queue.isFetching} onClick={() => {
              review.reset(); setSelected(item); setDecision('revision_required'); setNote('');
            }}><ClipboardCheck className="h-4 w-4" aria-hidden="true" />
              {t(item.latest_editorial_decision ? 'ifesQuality.reviewAgain' : 'ifesQuality.review')}
            </Button>
          </div>
        </li>; })}
      </ul>}
      {queue.isSuccess && !filtered.length && <p className="mt-5 text-sm text-muted-foreground">{t('ifesQuality.empty')}</p>}
      {queue.isSuccess && maxPage > 1 && <nav className="mt-5 flex flex-wrap items-center justify-end gap-3" aria-label={t('ifesQuality.pagination')}>
        <Button type="button" layout="contextual" variant="outline" disabled={activePage <= 1} onClick={() => setPage(Math.max(1, activePage - 1))}>{t('catalog.previous')}</Button>
        <span className="font-mono text-xs tabular-nums">{activePage} / {maxPage}</span>
        <Button type="button" layout="contextual" variant="outline" disabled={activePage >= maxPage} onClick={() => setPage(Math.min(maxPage, activePage + 1))}>
          {t('catalog.next')} <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </nav>}
    </section>
    <AlertDialog open={!!selected} onOpenChange={open => { if (!open && !review.isPending) setSelected(null); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('ifesQuality.dialog.title')}</AlertDialogTitle>
          <AlertDialogDescription>
            {t('ifesQuality.dialog.description', { title: selected?.item_title ?? '' })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <fieldset className="space-y-3" disabled={review.isPending}>
          <legend className="text-sm font-semibold">{t('ifesQuality.dialog.decision')}</legend>
          {ifesReviewDecisions.map(option => <label key={option} className="flex cursor-pointer items-start gap-3 border border-input p-3 text-sm">
            <input type="radio" name="facodi-review-decision" value={option}
              checked={decision === option} onChange={() => setDecision(option)}
              className="mt-1 accent-current" />
            <span><strong className="block">{t(`ifesQuality.decisions.${option}.label`)}</strong><span className="mt-1 block text-muted-foreground">{t(`ifesQuality.decisions.${option}.description`)}</span></span>
          </label>)}
          <label className="block text-sm font-semibold" htmlFor="facodi-review-note">{t('ifesQuality.dialog.note')}</label>
          <textarea id="facodi-review-note" rows={4} minLength={8} maxLength={2000} required
            value={note} onChange={e => setNote(e.target.value)}
            placeholder={t('ifesQuality.dialog.notePlaceholder')}
            className="block w-full resize-y border border-input bg-background p-3 text-sm" />
        </fieldset>
        {selected && !confirmationCurrent && <p role="alert" className="text-sm text-destructive">{t('ifesQuality.dialog.stale')}</p>}
        {review.error && <p role="alert" className="text-sm text-destructive">{t('ifesQuality.dialog.error')}</p>}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={review.isPending}>{t('common.cancel')}</AlertDialogCancel>
          <AlertDialogAction disabled={!confirmationCurrent || note.trim().length < 8 || review.isPending}
            onClick={event => {
              event.preventDefault();
              if (selected && confirmationCurrent && note.trim().length >= 8 && !review.isPending) {
                review.mutate({ key: selected.issue_key, decision, note: note.trim() }, {
                  onSuccess: () => { setSelected(null); setNote(''); },
                });
              }
            }}>{t(review.isPending ? 'ifesQuality.dialog.saving' : 'ifesQuality.dialog.confirm')}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </div>;
}

export default function EditorCourseQuality() {
  const { t } = useTranslation();
  const { user, role } = useAuth();
  const [view,setView] = useState<'ifes'|'school'|'curricular'>('ifes');
  if (!user || user.is_anonymous || !canAccessFacodiRoute(role,'editor')) return <PageState title={t('ifesQuality.accessTitle')} description={t('ifesQuality.accessDescription')} />;
  return <>
    <div role="group" aria-label={t('curricularReview.nav')} className="mb-5 flex flex-wrap gap-2">
      <Button type="button" layout="contextual" variant={view==='ifes' ? 'default' : 'outline'} aria-pressed={view==='ifes'} onClick={()=>setView('ifes')}>{t('schoolReview.legacy')}</Button>
      <Button type="button" layout="contextual" variant={view==='school' ? 'default' : 'outline'} aria-pressed={view==='school'} onClick={()=>setView('school')}>{t('schoolReview.tab')}</Button>
      <Button type="button" layout="contextual" variant={view==='curricular' ? 'default' : 'outline'} aria-pressed={view==='curricular'} onClick={()=>setView('curricular')}>{t('curricularReview.tab')}</Button>
    </div>
    {view==='curricular' ? <CurricularEditorialReview key={user.id} userId={user.id} /> : view==='school' ? <SchoolEditorialReview key={user.id} userId={user.id} /> : <IfesCourseQuality userId={user.id} />}
  </>;
}
