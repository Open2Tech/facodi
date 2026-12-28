import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import * as stylex from '@stylexjs/stylex';
import { spacing } from '@/shared/design/constants.stylex';
import { colors } from '@/shared/design/tokens.stylex';
import { Button } from '@/components/ui/button';

const styles = stylex.create({
  form: { display: 'grid', gap: spacing.sm, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: colors.input, paddingTop: spacing.md, marginTop: spacing.md },
  fields: { display: 'grid', gap: spacing.sm, minWidth: 0 },
  heading: { fontWeight: 600 },
  label: { display: 'grid', gap: spacing.xxs, minWidth: 0, fontSize: '0.875rem', fontWeight: 500 },
  textarea: { width: '100%', borderWidth: 1, borderStyle: 'solid', borderColor: colors.input, backgroundColor: colors.background, padding: spacing.sm, resize: 'vertical' },
  check: { display: 'flex', gap: spacing.xs, alignItems: 'flex-start', minHeight: 44, overflowWrap: 'anywhere', fontSize: '0.875rem' },
  error: { color: colors.destructive, fontSize: '0.875rem' },
});
const decisions = ['revision_required', 'editorial_verified', 'not_suitable'] as const;
type Decision = typeof decisions[number];
type Mutation = {
  isPending: boolean;
  isSuccess: boolean;
  error: unknown;
  mutateAsync: (input: { decision: Decision; note: string }) => Promise<unknown>;
};

interface Props {
  mutation: Mutation;
  onBusyChange: (busy: boolean) => void;
  confirmationKey: 'schoolReview.confirm' | 'curricularReview.confirm';
  busy?: boolean;
  approvalAllowed?: boolean;
  reviewerEligible?: boolean;
}

/** Shared decision controls; the domain-specific mutation and its authorization remain separate. */
export function EditorialDecisionForm({ mutation, onBusyChange, confirmationKey, busy = false, approvalAllowed = true, reviewerEligible = true }: Props) {
  const { t } = useTranslation();
  const [note, setNote] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [decision, setDecision] = useState<Decision>('revision_required');
  const submitting = useRef(false);
  const disabled = busy || mutation.isPending || !reviewerEligible;
  const eligible = !disabled && confirmed && note.trim().length >= 8 && note.trim().length <= 2000
    && (decision !== 'editorial_verified' || approvalAllowed);
  return <form {...stylex.props(styles.form)} aria-busy={mutation.isPending} onSubmit={async event => {
    event.preventDefault();
    if (!eligible || submitting.current) return;
    submitting.current = true; onBusyChange(true);
    try {
      await mutation.mutateAsync({ decision, note });
      setNote(''); setConfirmed(false);
    } catch { /* Report mutation errors below. */ }
    finally { submitting.current = false; onBusyChange(false); }
  }}>
    <fieldset disabled={disabled} {...stylex.props(styles.fields)}>
      <legend {...stylex.props(styles.heading)}>{t('schoolReview.decision')}</legend>
      {decisions.map(value => <label key={value} {...stylex.props(styles.check)}>
        <input type="radio" name="editorial-review-decision" value={value} checked={decision===value}
          disabled={value==='editorial_verified' && !approvalAllowed} onChange={()=>{setDecision(value);setConfirmed(false);}}/>
        {t('schoolReview.decisions.'+value)}
      </label>)}
      <label {...stylex.props(styles.label)}>{t('schoolReview.note')}
        <textarea {...stylex.props(styles.textarea)} rows={4} minLength={8} maxLength={2000} required value={note}
          onChange={event=>{setNote(event.target.value);setConfirmed(false);}}/>
      </label>
      <label {...stylex.props(styles.check)}><input type="checkbox" checked={confirmed} onChange={event=>setConfirmed(event.target.checked)}/>{t(confirmationKey)}</label>
    </fieldset>
    {!!mutation.error && <p role="alert" {...stylex.props(styles.error)}>{t('schoolReview.saveError')}</p>}
    {mutation.isSuccess && <p role="status">{t('schoolReview.saved')}</p>}
    <Button type="submit" layout="contextual" disabled={!eligible}>{t(mutation.isPending ? 'schoolReview.saving' : 'schoolReview.save')}</Button>
  </form>;
}
