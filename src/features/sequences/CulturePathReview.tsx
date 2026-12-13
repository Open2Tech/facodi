import { useId, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/auth/FormField';
import { PageState } from '@/components/layout/PageState';
import { StatusBadge } from '@/components/editorial/StatusBadge';
import { courseKeys } from '@/entities/course/course.keys';
import { decideCulturalPath, editCulturalPathDraft, listCulturalPathReview, PATH_REVIEW_CHECKS, type CulturalPathDecision, type CulturalPathDraftEdit, type CulturalPathReview } from '@/entities/course/culturePath.api';
import { safeExternalUrl } from '@/shared/lib/navigation';
import { plainText } from '@/shared/lib/text';
import { CulturePathDraftEditor } from './CulturePathDraftEditor';

export function CulturePathReview({ reviewerId }: { reviewerId: string }) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const key = courseKeys.culturePathsReview(reviewerId);
  const query = useQuery({ queryKey: key, queryFn: ({ signal }) => listCulturalPathReview(signal) });
  const decision = useMutation({
    mutationFn: (payload: CulturalPathDecision) => decideCulturalPath(payload), retry: false,
    onSuccess: () => client.invalidateQueries({ queryKey: courseKeys.all }),
    onError: () => client.invalidateQueries({ queryKey: key }),
  });
  const edit = useMutation({
    mutationFn: (payload: CulturalPathDraftEdit) => editCulturalPathDraft(payload), retry: false,
    onSuccess: () => client.invalidateQueries({ queryKey: courseKeys.all }),
  });
  return <section aria-labelledby="culture-path-review" className="space-y-5">
    <h2 id="culture-path-review" className="text-xl font-semibold">{t('culture.pathReview.heading')}</h2>
    <p className="text-sm text-muted-foreground">{t('culture.pathReview.scope')}</p>
    {edit.isSuccess && <p role="status" className="border border-input p-3 text-sm font-medium">{t('culture.draftEdit.completed')}</p>}
    {decision.isSuccess && <p role="status" className="border border-input p-3 text-sm font-medium">{t('culture.pathReview.completed')}</p>}
    {query.isPending ? <PageState loading /> : query.error ? <PageState level="h3" title={t('common.error')} retry={() => void query.refetch()} /> :
      !query.data.length ? <PageState level="h3" title={t('editor.empty')} description={t('editor.emptyDescription')} /> :
      <ul className="space-y-4">{query.data.map(path => <PathCard key={JSON.stringify([reviewerId,path.snapshot])}
        path={path} disabled={query.isFetching || decision.isPending || edit.isPending}
        edit={async payload => { await edit.mutateAsync(payload); }}
        decide={async payload => { await decision.mutateAsync(payload); }}
        reload={() => { decision.reset(); edit.reset(); void query.refetch(); }} />)}</ul>}
  </section>;
}

function PathCard({ path, disabled, decide, edit, reload }: {
  edit: (payload: CulturalPathDraftEdit) => Promise<void>;
  path: CulturalPathReview; disabled: boolean; decide: (payload: CulturalPathDecision) => Promise<void>; reload: () => void;
}) {
  const { t } = useTranslation();
  const heading = useId();
  const prefix = useId();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState('');
  const [checks, setChecks] = useState<Partial<Record<typeof PATH_REVIEW_CHECKS[number], boolean>>>({});
  const [confirm, setConfirm] = useState(false);
  const [failed, setFailed] = useState(false);
  const [completed, setCompleted] = useState(false);
  const inFlight = useRef(false);
  const withdrawing = path.published && path.status === 'active';
  const canDecide = path.eligible || withdrawing;
  const valid = canDecide && note.trim().length >= 20 && note.trim().length <= 2000 &&
    (withdrawing ? confirm : PATH_REVIEW_CHECKS.every(key => checks[key] === true));
  const actionLabel = t(withdrawing ? 'culture.pathReview.withdraw' : 'culture.pathReview.publish');
  function close() { setOpen(false); setNote(''); setChecks({}); setConfirm(false); setFailed(false); reload(); }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!valid || failed || disabled || completed || inFlight.current) return;
    inFlight.current = true;
    const common = { pathId: path.id, snapshot: path.snapshot, note: note.trim() };
    try {
      await decide(withdrawing ? { ...common, action: 'withdraw', confirm } :
        { ...common, action: 'publish', review: {
          order_checked: checks.order_checked === true, activities_checked: checks.activities_checked === true,
          scope_checked: checks.scope_checked === true, independent_review_attested: checks.independent_review_attested === true,
        } });
      setCompleted(true); setOpen(false);
    } catch { setFailed(true); }
    finally { inFlight.current = false; }
  }
  return <li className="min-w-0 space-y-4 border border-input p-5">
    <div className="flex flex-wrap items-center gap-3"><StatusBadge status={path.status} label={t('states.' + path.status, { defaultValue: path.status })} />
      <h3 className="break-words text-lg font-semibold">{path.title}</h3></div>
    {path.description && <p className="text-sm text-muted-foreground">{plainText(path.description)}</p>}
    <p className="text-sm font-semibold">{t('culture.pathReview.ready', { ready: path.members.filter(m => m.ready).length, total: path.members.length })}</p>
    {path.objectives.length > 0 && <ul className="list-disc space-y-1 pl-5 text-sm">{path.objectives.map((objective,i) => <li key={i}>{plainText(objective)}</li>)}</ul>}
    {path.design?.suggested_activity && <p className="text-sm">{plainText(path.design.suggested_activity)}</p>}
    {path.design?.self_assessment_criteria && <p className="text-sm text-muted-foreground">{plainText(path.design.self_assessment_criteria)}</p>}
    <ol className="space-y-2">{path.members.map((member,i) => {
      const url = safeExternalUrl(member.source_url);
      return <li key={member.relation_id + ':' + i} className="border border-input p-3 text-sm">
        <p className="font-medium">{member.position ?? '–'}. {url ? <a href={url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">{member.title}</a> : member.title}</p>
        <p className="text-muted-foreground">{t(member.ready ? 'culture.pathReview.memberReady' : 'culture.pathReview.memberPending')}</p>
        {member.activity && <p className="mt-1">{plainText(member.activity)}</p>}
      </li>;
    })}</ol>
    {!canDecide && path.status === 'draft' && <p className="border border-input p-3 text-sm">{t('culture.pathReview.blocked')}</p>}
    {path.status === 'draft' && !path.published && !open && !completed && path.members.every(m => !!m.video_id) &&
      (editing ? <CulturePathDraftEditor path={path} disabled={disabled} save={async payload => { await edit(payload); setEditing(false); }}
        cancel={() => { setEditing(false); reload(); }} /> :
        <Button type="button" variant="outline" disabled={disabled} onClick={() => setEditing(true)}>{t('culture.draftEdit.heading')}</Button>)}
    {canDecide && !completed && !editing && (open ? <form aria-labelledby={heading} onSubmit={submit} className="space-y-4 border border-input p-4">
      <h4 id={heading} className="font-semibold">{actionLabel}: {path.title}</h4>
      <fieldset disabled={disabled || failed} className="space-y-3">
        {withdrawing ? <label htmlFor={prefix + 'withdraw'} className="flex items-start gap-3 text-sm">
          <Checkbox id={prefix + 'withdraw'} checked={confirm} onCheckedChange={v => setConfirm(v === true)} />{t('culture.pathReview.confirmWithdraw')}
        </label> : PATH_REVIEW_CHECKS.map(key => <label key={key} htmlFor={prefix + key} className="flex items-start gap-3 text-sm">
          <Checkbox id={prefix + key} checked={checks[key] === true} onCheckedChange={v => setChecks(previous => ({ ...previous, [key]: v === true }))} />{t('culture.pathReview.' + key)}
        </label>)}
        <FormField label={t('culture.pathReview.reviewNote')}>{props => <Textarea {...props} value={note} maxLength={2000} rows={4} onChange={event => setNote(event.target.value)} />}</FormField>
      </fieldset>
      {failed && <p role="alert" className="text-sm text-destructive">{t('culture.decision.reload')}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" className="min-h-11 whitespace-normal" disabled={!valid || disabled || failed}>{actionLabel}</Button>
        <Button type="button" className="min-h-11" variant="outline" disabled={disabled} onClick={close}>{t('common.cancel')}</Button>
      </div>
    </form> : <Button className="min-h-11 whitespace-normal" variant={withdrawing ? 'outline' : 'default'} disabled={disabled}
      onClick={() => setOpen(true)}>{actionLabel}</Button>)}
  </li>;
}
