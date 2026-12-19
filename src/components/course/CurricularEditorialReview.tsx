import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import * as stylex from '@stylexjs/stylex';
import { spacing } from '@/shared/design/constants.stylex';
import { colors } from '@/shared/design/tokens.stylex';
import { Button } from '@/components/ui/button';
import { NativeSelect } from '@/components/ui/native-select';
import { StudyReferenceText } from '@/components/course/StudyReferenceText';
import { usePublicCourses } from '@/features/courses/queries/useCourses';
import { useCurricularReviewQueue, useRecordCurricularReview } from '@/features/courses/queries/useCurricularEditorialReview';
import { type CurricularReviewDecision, type CurricularReviewItem } from '@/entities/course/curricularEditorialReview.api';
import { safeExternalUrl } from '@/shared/lib/navigation';

const styles = stylex.create({
  section: { display: 'flex', flexDirection: 'column', gap: spacing.md, minWidth: 0 },
  title: { fontSize: '1.75rem', fontWeight: 600, overflowWrap: 'anywhere' },
  muted: { color: colors.mutedForeground, fontSize: '0.875rem', overflowWrap: 'anywhere' },
  controls: { display: 'grid', gridTemplateColumns: { default: 'minmax(0, 1fr)', '@media (min-width: 640px)': 'repeat(2,minmax(0,1fr))' }, gap: spacing.sm },
  label: { display: 'grid', gap: spacing.xxs, minWidth: 0, fontSize: '0.875rem', fontWeight: 500 },
  panel: { borderWidth: 1, borderStyle: 'solid', borderColor: colors.input, padding: spacing.md, display: 'flex', flexDirection: 'column', gap: spacing.md, minWidth: 0 },
  field: { whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', fontSize: '0.875rem' },
  heading: { fontWeight: 600 },
  link: { color: colors.foreground, textDecoration: 'underline', overflowWrap: 'anywhere' },
  list: { paddingInlineStart: spacing.lg, listStyleType: 'disc', display: 'grid', gap: spacing.xs, overflowWrap: 'anywhere' },
  form: { display: 'grid', gap: spacing.sm, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: colors.input, paddingTop: spacing.md },
  textarea: { width: '100%', borderWidth: 1, borderStyle: 'solid', borderColor: colors.input, backgroundColor: colors.background, padding: spacing.sm, resize: 'vertical' },
  check: { display: 'flex', gap: spacing.xs, alignItems: 'flex-start', minHeight: 44, overflowWrap: 'anywhere', fontSize: '0.875rem' },
  error: { color: colors.destructive, fontSize: '0.875rem' },
  snapshot: { whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', maxHeight: '24rem', overflowY: 'auto', fontSize: '0.75rem', backgroundColor: colors.muted, padding: spacing.sm },
});
const decisions: CurricularReviewDecision[] = ['revision_required', 'editorial_verified', 'not_suitable'];
const fields = ['concept_note','activity_prompt','suggested_deliverable','self_review_criteria','self_assessment_criteria','worked_solution','reference_solution','starter_code','source_attribution','source_license_note'] as const;
const fieldLabels: Record<typeof fields[number], string> = {
  concept_note: 'schoolReview.fields.concept_note', activity_prompt: 'schoolReview.fields.activity_prompt',
  suggested_deliverable: 'schoolReview.fields.suggested_deliverable', self_review_criteria: 'schoolReview.fields.self_review_criteria',
  self_assessment_criteria: 'schoolReview.fields.self_review_criteria', worked_solution: 'schoolReview.fields.worked_solution',
  reference_solution: 'schoolReview.fields.worked_solution', starter_code: 'curricularReview.starterCode',
  source_attribution: 'curricularReview.attribution', source_license_note: 'curricularReview.license',
};
const asText = (value: unknown) => typeof value === 'string' && value.trim() ? value : undefined;
function sourceHref(value: unknown) { return safeExternalUrl(asText(value)); }
function SourceLink({ value }: { value: unknown }) {
  const href = sourceHref(value);
  return href ? <a {...stylex.props(styles.link)} href={href} target="_blank" rel="noopener noreferrer">{href}</a> : null;
}

function ReviewForm({ item, userId, busy, onBusyChange }: { item: CurricularReviewItem; userId: string; busy: boolean; onBusyChange: (value: boolean) => void }) {
  const { t } = useTranslation();
  const [note, setNote] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [decision, setDecision] = useState<CurricularReviewDecision>('revision_required');
  const mutation = useRecordCurricularReview(userId, item);
  const submitting = useRef(false);
  const snapshot = item.review_content;
  const meta = snapshot.module.metadata;
  const relMeta = snapshot.relation.metadata;
  const evidence = relMeta.curriculum_evidence && typeof relMeta.curriculum_evidence === 'object' && !Array.isArray(relMeta.curriculum_evidence)
    ? relMeta.curriculum_evidence as Record<string, unknown> : {};
  const links = [...new Set([snapshot.course.plan_url, snapshot.unit.plan_url, snapshot.course.source_url, snapshot.unit.source_url,
    snapshot.module.source_url, meta.source_locator, meta.source_ppc_url, evidence.official_profile, evidence.official_matrix,
    evidence.official_authorization].map(sourceHref).filter((value): value is string => !!value))];
  const objectives = Array.isArray(snapshot.module.objectives) ? snapshot.module.objectives.filter((v): v is string => typeof v === 'string') : [];
  const eligible = confirmed && item.reviewer_eligible && !busy && note.trim().length >= 8 && note.trim().length <= 2000;
  return <section {...stylex.props(styles.panel)} aria-labelledby="curricular-review-item">
    <h3 id="curricular-review-item" {...stylex.props(styles.title)}>{item.item_title}</h3>
    <p {...stylex.props(styles.muted)}>{snapshot.course.title} · {item.unit_title}</p>
    <p {...stylex.props(styles.muted)}>{t('schoolReview.fingerprint')}: {item.content_fingerprint}</p>
    {item.latest_editorial_decision && <p role="status">{t(item.review_is_current ? 'curricularReview.current' : 'curricularReview.stale')}: {t('schoolReview.decisions.' + item.latest_editorial_decision)}</p>}
    {snapshot.module.description && <p {...stylex.props(styles.field)}><StudyReferenceText text={snapshot.module.description}/></p>}
    {objectives.length > 0 && <div>
      <h4 {...stylex.props(styles.heading)}>{t('schoolReview.objectives')}</h4>
      <ul {...stylex.props(styles.list)}>{objectives.map((v, i) => <li key={i}>{v}</li>)}</ul>
    </div>}
    <div {...stylex.props(styles.section)}>
      <h4 {...stylex.props(styles.heading)}>{t('curricularReview.mapping')}</h4>
      {[relMeta.topic_alignment, relMeta.mapping_basis, evidence.scope_note].map((v, i) => asText(v) && <p key={i} {...stylex.props(styles.field)}><StudyReferenceText text={asText(v)!}/></p>)}
    </div>
    {fields.map(field => {
      const value = asText(meta[field]);
      return value ? <div key={field}><h4 {...stylex.props(styles.heading)}>{t(fieldLabels[field])}</h4>
        <p {...stylex.props(styles.field)}><StudyReferenceText text={value}/></p></div> : null;
    })}
    <div {...stylex.props(styles.section)}>
      <h4 {...stylex.props(styles.heading)}>{t('curricularReview.sources')}</h4>
      {links.length > 0 && <ul {...stylex.props(styles.list)}>{links.map(url => <li key={url}><SourceLink value={url}/></li>)}</ul>}
      <ul {...stylex.props(styles.list)}>{snapshot.direct_sources.map(source => <li key={source.relation.id}>
        {source.object.title}{source.object.source_url && <> — <SourceLink value={source.object.source_url}/></>}
        {asText(source.object.metadata.license) && <p {...stylex.props(styles.muted)}>{asText(source.object.metadata.license)}</p>}
      </li>)}</ul>
    </div>
    <details>
      <summary>{t('curricularReview.fullSnapshot')}</summary>
      <pre {...stylex.props(styles.snapshot)}>{JSON.stringify(snapshot, null, 2)}</pre>
    </details>
    {item.latest_editorial_note && <blockquote>{t('schoolReview.previousNote')}: {item.latest_editorial_note}</blockquote>}
    {!item.reviewer_eligible && <p role="alert" {...stylex.props(styles.error)}>{t('curricularReview.ineligible')}</p>}
    <form {...stylex.props(styles.form)} aria-busy={mutation.isPending} onSubmit={async event => {
      event.preventDefault();
      if (!eligible || mutation.isPending || submitting.current) return;
      submitting.current = true; onBusyChange(true);
      try {
        await mutation.mutateAsync({ decision, note });
        setNote(''); setConfirmed(false);
      } catch { /* The mutation error is shown below. */ }
      finally { submitting.current = false; onBusyChange(false); }
    }}>
      <fieldset disabled={mutation.isPending || !item.reviewer_eligible} {...stylex.props(styles.section)}>
        <legend {...stylex.props(styles.heading)}>{t('schoolReview.decision')}</legend>
        {decisions.map(value => <label key={value} {...stylex.props(styles.check)}>
          <input type="radio" name="curricular-review-decision" value={value} checked={decision===value} onChange={()=>{setDecision(value);setConfirmed(false);}}/>
          {t('schoolReview.decisions.'+value)}
        </label>)}
        <label {...stylex.props(styles.label)}>{t('schoolReview.note')}
          <textarea {...stylex.props(styles.textarea)} rows={4} minLength={8} maxLength={2000} required value={note} onChange={event=>{setNote(event.target.value);setConfirmed(false);}}/>
        </label>
        <label {...stylex.props(styles.check)}><input type="checkbox" checked={confirmed} onChange={event=>setConfirmed(event.target.checked)}/>{t('curricularReview.confirm')}</label>
      </fieldset>
      {mutation.error && <p role="alert" {...stylex.props(styles.error)}>{t('schoolReview.saveError')}</p>}
      {mutation.isSuccess && <p role="status">{t('schoolReview.saved')}</p>}
      <Button type="submit" layout="contextual" disabled={!eligible || mutation.isPending}>{t(mutation.isPending ? 'schoolReview.saving' : 'schoolReview.save')}</Button>
    </form>
  </section>;
}

/** Another view inside the existing protected editorial-quality route. */
export function CurricularEditorialReview({ userId }: { userId: string }) {
  const { t } = useTranslation();
  const courses = usePublicCourses();
  const [courseId, setCourseId] = useState('');
  const [relationId, setRelationId] = useState('');
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState('pending');
  const course = courses.data?.find(c => c.id===courseId);
  const queue = useCurricularReviewQueue(userId, course?.id);
  const rows = queue.isSuccess ? queue.data : [];
  const pending = rows.filter(row => !row.review_is_current).length;
  const visible = rows.filter(row=>filter==='all' || !row.review_is_current);
  const selected = visible.find(row=>row.relation_id===relationId);
  return <section {...stylex.props(styles.section)} aria-labelledby="curricular-review-heading">
    <h1 id="curricular-review-heading" {...stylex.props(styles.title)}>{t('curricularReview.title')}</h1>
    <p {...stylex.props(styles.muted)}>{t('curricularReview.notice')}</p>
    {courses.isPending && <p role="status">{t('schoolReview.loading')}</p>}
    {courses.isError && <p role="alert">{t('schoolReview.unavailable')}</p>}
    {courses.isSuccess && <label {...stylex.props(styles.label)}>{t('curricularReview.course')}
      <NativeSelect value={courseId} disabled={busy} onChange={event=>{setCourseId(event.target.value);setRelationId('');}}>
        <option value="">{t('curricularReview.chooseCourse')}</option>
        {courses.data.map(c=><option key={c.id} value={c.id}>{c.title} · {c.code}</option>)}
      </NativeSelect>
    </label>}
    {course && <>
      <Button type="button" variant="outline" layout="contextual" disabled={busy || queue.isFetching} onClick={()=>void queue.refetch()}>{t('schoolReview.refresh')}</Button>
      {queue.isPending && <p role="status">{t('schoolReview.loading')}</p>}
      {queue.isError && <p role="alert">{t('schoolReview.unavailable')}</p>}
      {queue.isSuccess && <>
        <p role="status">{t('curricularReview.count',{ pending,total:rows.length })}</p>
        <div {...stylex.props(styles.controls)}>
          <label {...stylex.props(styles.label)}>{t('schoolReview.filter')}
            <NativeSelect value={filter} disabled={busy} onChange={event=>{setFilter(event.target.value);setRelationId('');}}>
              <option value="pending">{t('schoolReview.pending')}</option><option value="all">{t('schoolReview.all')}</option>
            </NativeSelect>
          </label>
          <label {...stylex.props(styles.label)}>{t('curricularReview.association')}
            <NativeSelect value={selected?.relation_id ?? ''} disabled={busy || queue.isFetching} onChange={event=>setRelationId(event.target.value)}>
              <option value="">{t('curricularReview.chooseAssociation')}</option>
              {visible.map(item=><option key={item.relation_id} value={item.relation_id}>{item.unit_title} — {item.item_title}</option>)}
            </NativeSelect>
          </label>
        </div>
        {!visible.length && <p>{t('curricularReview.empty')}</p>}
        {selected && <ReviewForm key={selected.relation_id+':'+selected.content_fingerprint} item={selected} userId={userId} busy={busy || queue.isFetching} onBusyChange={setBusy}/>}
      </>}
    </>}
  </section>;
}
