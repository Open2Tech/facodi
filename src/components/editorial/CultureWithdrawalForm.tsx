import { useId, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/auth/FormField';
import { cultureReleaseSnapshotKey, type CultureReleaseSnapshot } from '@/entities/course/cultureRelease';
import { cultureWithdrawalPayload, type CultureWithdrawalPayload } from '@/entities/course/cultureWithdrawal';

type Props = { snapshot: CultureReleaseSnapshot; title: string;
  onWithdraw: (payload: CultureWithdrawalPayload) => Promise<void>; onCancel: () => void };

export function CultureWithdrawalForm(props: Props) {
  return <WithdrawalForm key={cultureReleaseSnapshotKey(props.snapshot)} {...props} />;
}
function WithdrawalForm({ snapshot, title, onWithdraw, onCancel }: Props) {
  const { t } = useTranslation();
  const heading = useId(), checkId = useId();
  const [reason, setReason] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [state, setState] = useState<'idle' | 'busy' | 'failed' | 'completed'>('idle');
  const locked = useRef(false);
  const payload = cultureWithdrawalPayload(snapshot, reason, confirm);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked.current || state !== 'idle' || !payload) return;
    locked.current = true;
    setState('busy');
    try { await onWithdraw(payload); setState('completed'); }
    catch { setState('failed'); }
  }
  return <form aria-labelledby={heading} aria-busy={state === 'busy'} onSubmit={submit}
    className="min-w-0 space-y-4 border border-input p-4 sm:p-5">
    <h3 id={heading} className="break-words text-lg font-semibold">{t('culture.withdrawal.title')}: {title}</h3>
    <p className="text-sm text-muted-foreground">{t('culture.withdrawal.scope')}</p>
    <fieldset disabled={state !== 'idle'} className="space-y-3">
      <FormField label={t('culture.withdrawal.reason')} hint={t('culture.withdrawal.hint')}>
        {props => <Textarea {...props} value={reason} rows={5} maxLength={2000}
          onChange={event => setReason(event.target.value)} />}
      </FormField>
      <label htmlFor={checkId} className="flex min-h-11 cursor-pointer items-start gap-3 border border-input p-3 text-sm">
        <Checkbox id={checkId} checked={confirm} disabled={state !== 'idle'} className="mt-1 h-5 w-5"
          onCheckedChange={value => setConfirm(value === true)} />
        <span className="min-w-0 break-words">{t('culture.withdrawal.confirm')}</span>
      </label>
    </fieldset>
    {state === 'failed' && <p role="alert" className="text-sm font-semibold text-destructive">{t('culture.withdrawal.reload')}</p>}
    {state === 'completed' && <p role="status" className="text-sm font-semibold">{t('culture.withdrawal.completed')}</p>}
    <div className="flex flex-wrap gap-2">
      <Button type="submit" variant="destructive" className="min-h-11 whitespace-normal"
        disabled={!payload || state !== 'idle'}>{t('culture.withdrawal.submit')}</Button>
      <Button type="button" variant="outline" className="min-h-11" disabled={state === 'busy'} onClick={onCancel}>{t('common.cancel')}</Button>
    </div>
  </form>;
}
