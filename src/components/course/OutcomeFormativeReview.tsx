import { useState } from 'react';
import * as stylex from '@stylexjs/stylex';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import type { OutcomeFormativeReview as Review } from '@/entities/course/outcomeFormativeReview';
import { criterionIndex } from '@/entities/course/schoolOutcomeReview';
import { useAuth } from '@/features/auth/useAuth';
import { useSchoolOutcomeReview } from '@/features/courses/queries/useSchoolOutcomeReview';
import { dimensions, fonts, spacing } from '@/shared/design/constants.stylex';
import { colors } from '@/shared/design/tokens.stylex';

const styles = stylex.create({
  disclosure: { borderWidth: dimensions.borderThin, borderStyle: 'solid', borderColor: colors.input, backgroundColor: colors.background },
  review: { marginTop: spacing.sm },
  summary: {
    boxSizing: 'border-box',
    minHeight: dimensions.touch,
    padding: spacing.sm,
    cursor: 'pointer',
    fontWeight: 600,
    outline: { default: null, ':focus-visible': `2px solid ${colors.ring}` },
    outlineOffset: '-2px',
  },
  content: {
    display: 'flex', flexDirection: 'column', alignItems: 'start', gap: spacing.sm, padding: spacing.sm,
    borderTopWidth: dimensions.borderThin, borderTopStyle: 'solid', borderTopColor: colors.input,
  },
  status: { color: colors.mutedForeground, fontSize: '0.875rem' },
  count: { fontFamily: fonts.mono, fontSize: '0.875rem', fontVariantNumeric: 'tabular-nums' },
  criteria: { width: '100%' },
  criterion: {
    display: 'flex', alignItems: 'start', gap: spacing.sm, cursor: 'pointer',
    minHeight: dimensions.touch, paddingBlock: spacing.xs,
  },
  readOnly: { cursor: 'default' },
  checkbox: {
    flexShrink: 0, width: '1rem', height: '1rem', marginTop: spacing.xxs, accentColor: colors.primary,
    outline: { default: null, ':focus-visible': `2px solid ${colors.ring}` }, outlineOffset: '2px',
  },
  text: { minWidth: 0, overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' },
  reference: {
    overflowWrap: 'anywhere', textDecorationLine: 'underline', textUnderlineOffset: '0.2em',
  },
});

export function OutcomeFormativeReview({ review, outcomeId, school }: { review: Review; outcomeId: string; school: boolean }) {
  const { t } = useTranslation();
  const { user, loading } = useAuth();
  const [open, setOpen] = useState(false);
  const ownerId = school && user && !user.is_anonymous ? user.id : null;
  return (
    <details {...stylex.props(styles.disclosure, styles.review)} onToggle={event => setOpen(event.currentTarget.open)}>
      <summary {...stylex.props(styles.summary)}>{t('studyModules.selfReview')}</summary>
      {school && loading
        ? <div {...stylex.props(styles.content)}><p role="status">{t('studyModules.outcomeReview.loading')}</p></div>
        : ownerId
          ? <PrivateReview key={ownerId} ownerId={ownerId} outcomeId={outcomeId} open={open} />
          : <LocalReview key={user?.id ?? 'visitor'} review={review} />}
    </details>
  );
}

function LocalReview({ review }: { review: Review }) {
  const { t } = useTranslation();
  const [checked, setChecked] = useState<readonly number[]>([]);
  return (
    <div {...stylex.props(styles.content)}>
      <p {...stylex.props(styles.status)}>{t('studyModules.outcomeReview.notice')}</p>
      <Checklist review={review} checked={checked} onChange={(index, value) =>
        setChecked(previous => value ? [...previous, index] : previous.filter(item => item !== index))} />
    </div>
  );
}

function PrivateReview({ ownerId, outcomeId, open }: { ownerId: string; outcomeId: string; open: boolean }) {
  const { t } = useTranslation();
  const state = useSchoolOutcomeReview(ownerId, outcomeId, open);
  if (!open) return null;
  return (
    <div {...stylex.props(styles.content)}>
      {state.readError ? <p role="alert">{t('studyModules.outcomeReview.readError')}</p>
        : state.unavailable ? <p role="status">{t('studyModules.outcomeReview.unavailable')}</p>
          : !state.ready ? <p role="status">{t('studyModules.outcomeReview.loading')}</p>
            : <>
              <p {...stylex.props(styles.status)}>{t('studyModules.outcomeReview.privateNotice')}</p>
              <a href={state.ready.context.reference.href} target="_blank" rel="noopener noreferrer" {...stylex.props(styles.reference)}>
                {state.ready.context.reference.title}
              </a>
              <p {...stylex.props(styles.text)}>{state.ready.context.guidance}</p>
              <Checklist key={state.ready.context.fingerprint} review={state.ready.context} checked={state.ready.checked}
                readOnly={state.saving || state.saveError} onChange={(index, value) => state.setCheck(criterionIndex.parse(index), value)} />
              {state.saving && <p role="status">{t('studyModules.outcomeReview.saving')}</p>}
              {state.saveError && <p role="alert">{t('studyModules.outcomeReview.saveError')}</p>}
            </>}
      {(state.readError || (state.ready && state.saveError)) && (
        <Button variant="outline" size="sm" type="button" layout="contextual" onClick={state.reload}>
          {t('studyModules.outcomeReview.reload')}
        </Button>
      )}
    </div>
  );
}

function Checklist({ review, checked, onChange, readOnly = false }: {
  review: Pick<Review, 'criteria' | 'workedCheck'>;
  checked: readonly number[];
  onChange: (index: number, checked: boolean) => void;
  readOnly?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <>
      <p role="status" {...stylex.props(styles.count)}>
        {t('studyModules.outcomeReview.checked', { count: checked.length, total: review.criteria.length })}
      </p>
      <div {...stylex.props(styles.criteria)}>
        {review.criteria.map((criterion, index) => (
          <label key={criterion} {...stylex.props(styles.criterion, readOnly && styles.readOnly)}>
            <input type="checkbox" checked={checked.includes(index)} aria-disabled={readOnly || undefined}
              onChange={event => { if (!readOnly) onChange(index, event.currentTarget.checked); }}
              {...stylex.props(styles.checkbox)} />
            <span {...stylex.props(styles.text)}>{criterion}</span>
          </label>
        ))}
      </div>
      <details {...stylex.props(styles.disclosure, styles.criteria)}>
        <summary {...stylex.props(styles.summary)}>{t('studyModules.outcomeReview.workedCheck')}</summary>
        <div {...stylex.props(styles.content)}><p {...stylex.props(styles.text)}>{review.workedCheck}</p></div>
      </details>
    </>
  );
}
