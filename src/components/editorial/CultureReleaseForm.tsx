import { useId, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/auth/FormField';
import { cultureReleaseDecisionSchema } from '@/shared/lib/validation';
import { CULTURE_REVIEW_CHECKS, cultureReleasePayload, cultureReleaseSnapshotKey, type CultureReleasePayload, type CultureReleaseSnapshot } from '@/entities/course/cultureRelease';

type Props = {
  snapshot: CultureReleaseSnapshot;
  title: string;
  onRelease: (payload: CultureReleasePayload) => Promise<void>;
  onCancel: () => void;
};

/** Remount on any reviewed snapshot change. Never carry attestations to newer evidence. */
export function CultureReleaseForm(props: Props) {
  return <ReviewForm key={cultureReleaseSnapshotKey(props.snapshot)} {...props} />;
}

function ReviewForm({ snapshot, title, onRelease, onCancel }: Props) {
  const { t } = useTranslation();
  const heading = useId();
  const checksId = useId();
  const [checks, setChecks] = useState<Partial<Record<typeof CULTURE_REVIEW_CHECKS[number], boolean>>>({});
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [failed, setFailed] = useState(false);
  const inFlight = useRef(false);
  const released = useRef(false);
  const result = cultureReleaseDecisionSchema.safeParse({ review: checks, note });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current || released.current || failed || !result.success) return;
    inFlight.current = true;
    setBusy(true);
    setFailed(false);
    try {
      await onRelease(cultureReleasePayload(snapshot, result.data));
      released.current = true;
      setCompleted(true);
    } catch {
      // Preserve the note; the parent must reload the authoritative snapshot before retry.
      setFailed(true);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return <form aria-labelledby={heading} aria-busy={busy} onSubmit={submit}
    className="min-w-0 space-y-5 border border-input p-4 sm:p-5">
    <h3 id={heading} className="break-words text-lg font-semibold">{t('culture.decision.title')}: {title}</h3>
    <p className="text-sm text-muted-foreground">{t('culture.decision.scope')}</p>
    <fieldset disabled={busy || completed || failed} className="space-y-3">
      <legend className="mb-2 text-sm font-semibold">{t('culture.decision.checks')}</legend>
      {CULTURE_REVIEW_CHECKS.map(key => <label key={key} htmlFor={checksId + key}
        className="flex min-h-11 cursor-pointer items-start gap-3 border border-input p-3 text-sm">
        <Checkbox id={checksId + key} checked={checks[key] === true} disabled={busy || completed || failed}
          className="mt-1 h-5 w-5" onCheckedChange={value => setChecks(previous => ({ ...previous, [key]: value === true }))} />
        <span className="min-w-0 break-words">{t('culture.decision.attestation.' + key)}</span>
      </label>)}
      <FormField label={t('culture.decision.note')} hint={t('culture.decision.noteHint')}>
        {props => <Textarea {...props} value={note} maxLength={2000} rows={5}
          onChange={event => setNote(event.target.value)} />}
      </FormField>
    </fieldset>
    {failed && <p role="alert" className="text-sm font-semibold text-destructive">{t('culture.decision.reload')}</p>}
    {completed && <p role="status" className="text-sm font-semibold">{t('culture.decision.completed')}</p>}
    <div className="flex flex-wrap gap-2">
      <Button type="submit" className="min-h-11 whitespace-normal"
        disabled={!result.success || busy || completed || failed}>{t('culture.decision.publish')}</Button>
      <Button type="button" className="min-h-11" variant="outline" disabled={busy} onClick={onCancel}>{t('common.cancel')}</Button>
    </div>
  </form>;
}
