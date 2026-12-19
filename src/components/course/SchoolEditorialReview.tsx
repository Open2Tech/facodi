import { StudyReferenceText } from '@/components/course/StudyReferenceText';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { type SchoolReviewDecision, type SchoolReviewItem } from '@/entities/course/schoolEditorialReview.api';
import { useRecordSchoolReview, useSchoolReviewCourses, useSchoolReviewQueue } from '@/features/courses/queries/useSchoolEditorialReview';
import { parseFormativeQuiz } from '@/entities/module/formativeQuiz';
import { NativeSelect } from '@/components/ui/native-select';

// Exact initial beta scope; a priority label is not an approval or publication.
const pilotModules = new Set([
  'facodi-escola-pratica-pt-10-matematica-a-funcoes',
  'facodi-escola-pratica-pt-11-matematica-a-sucessoes',
  'facodi-escola-pratica-pt-12-matematica-a-exponenciais',
  'facodi-escola-pratica-br-1-matematica-funcoes',
  'facodi-escola-pratica-br-2-matematica-estatistica',
  'facodi-escola-pratica-br-3-matematica-volumes',
]);
const isPilot = (item: SchoolReviewItem) => pilotModules.has(item.module_slug);

const decisions: SchoolReviewDecision[] = ['revision_required','editorial_verified','not_suitable'];
const contentFields = ['concept_note','activity_prompt','suggested_deliverable','self_review_criteria','worked_solution'] as const;
// Mirror the narrow open-activity contract. The backend remains the authorization boundary.
const openActivityYears = new Map<string, number>([
  ['facodi-escola-pratica-pt-10-emr-dignidade-direitos',10],
  ['facodi-escola-pratica-pt-11-emr-etica-economia-pobreza',11],
  ['facodi-escola-pratica-pt-12-emr-ciencia-etica-ia',12],
]);
const isOpenActivity = (item: SchoolReviewItem) => {
  const source = item.review_content.source_first_case;
  if (source && item.module_slug.startsWith('facodi-escola-caso-atividade-')) {
    return item.review_content.formative_quiz === null &&
      contentFields.every(field => item.review_content[field].trim().length > 0) &&
      source.rubric.length === 4 && source.rubric.every(row => Number.isInteger(row[1]) && row[1] > 0 && row[0].trim() && row[2].trim()) &&
      source.rubric.reduce((sum,row) => sum + row[1],0) === 100;
  }
  const year = openActivityYears.get(item.module_slug);
  return year !== undefined && item.school_years.length === 1 && item.school_years[0] === year &&
    item.review_content.formative_quiz === null &&
    contentFields.every(field => item.review_content[field].trim().length > 0);
};

function ReviewForm({ item, userId, onBusyChange }: { item: SchoolReviewItem; userId: string; onBusyChange: (busy:boolean)=>void }) {
  const { t } = useTranslation();
  const [decision,setDecision] = useState<SchoolReviewDecision>('revision_required');
  const [note,setNote] = useState('');
  const [confirmed,setConfirmed] = useState(false);
  const quiz = parseFormativeQuiz(item.review_content);
  const openActivity = isOpenActivity(item);
  const source = item.review_content.source_first_case;
  const assessmentValid = source ? openActivity : !!quiz || openActivity;
  const mutation = useRecordSchoolReview(userId, item);
  const submitting = useRef(false);
  const eligible = confirmed && note.trim().length >= 8 && note.trim().length <= 2000 &&
    (decision !== 'editorial_verified' || assessmentValid);
  return <section aria-labelledby="school-review-content" className="mt-5 border border-input p-4 sm:p-6">
    <h3 id="school-review-content" className="text-xl font-semibold [overflow-wrap:anywhere]">{item.item_title}</h3>
    <p className="mt-2 text-sm text-muted-foreground">{t('schoolReview.fingerprint')}: <span className="break-all font-mono">{item.content_fingerprint}</span></p>
    {item.review_content.description && <p className="mt-4 whitespace-pre-wrap [overflow-wrap:anywhere]">{item.review_content.description}</p>}
    <h4 className="mt-4 font-semibold">{t('schoolReview.objectives')}</h4>
    <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{item.review_content.objectives.map((objective,i)=><li key={i}>{objective}</li>)}</ul>
    {contentFields.map(field=><div key={field} className="mt-5 border-t border-input pt-4">
      <h4 className="font-semibold">{t('schoolReview.fields.'+field)}</h4>
      <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed [overflow-wrap:anywhere]"><StudyReferenceText text={item.review_content[field]} /></p>
    </div>)}
    {source && <section aria-labelledby="school-source-evidence" className="mt-5 space-y-3 border-t border-input pt-4 text-sm">
      <h4 id="school-source-evidence" className="font-semibold">{t('schoolReview.sourceEvidence')}</h4>
      <p className="text-muted-foreground">{t('schoolReview.sourceEvidenceNotice')}</p>
      <p className="font-medium [overflow-wrap:anywhere]">{source.source_title}</p>
      <p className="[overflow-wrap:anywhere]"><StudyReferenceText text={source.source_url} /></p>
      <p className="whitespace-pre-wrap [overflow-wrap:anywhere]"><StudyReferenceText text={source.citation} /></p>
      <p className="whitespace-pre-wrap [overflow-wrap:anywhere]"><StudyReferenceText text={source.locator} /></p>
      <p className="font-medium">{t(source.license_verified ? 'schoolReview.licenseVerified' : 'schoolReview.licenseUnverified')}{source.license ? ': ' + source.license : ''}</p>
      <p className="whitespace-pre-wrap [overflow-wrap:anywhere]"><StudyReferenceText text={source.rights_note} /></p>
      {source.module_reference_review && (source.module_reference_review.citation && source.module_reference_review.citation !== source.citation ||
        source.module_reference_review.license_scope_note && source.module_reference_review.license_scope_note !== source.rights_note ||
        source.module_reference_review.license && source.module_reference_review.license !== source.license ||
        typeof source.module_reference_review.license_verified === 'boolean' && source.module_reference_review.license_verified !== source.license_verified) &&
        <div className="space-y-1 border-l-2 border-input pl-3">
          <h5 className="font-medium">{t('schoolReview.moduleReferenceReview')}</h5>
          {source.module_reference_review.citation && <p><StudyReferenceText text={source.module_reference_review.citation} /></p>}
          {source.module_reference_review.license && <p>{source.module_reference_review.license}</p>}
          {typeof source.module_reference_review.license_verified === 'boolean' && <p>{t(source.module_reference_review.license_verified ? 'schoolReview.licenseVerified' : 'schoolReview.licenseUnverified')}</p>}
          {source.module_reference_review.license_scope_note && <p><StudyReferenceText text={source.module_reference_review.license_scope_note} /></p>}
        </div>}
      <h5 className="font-medium">{t('schoolReview.curriculumContext')}</h5>
      {source.curriculum_summary.map((summary,i)=><p key={i}>{summary}</p>)}
      <ul className="list-disc space-y-1 pl-5">{source.units.map(unit=><li key={unit.slug}>{unit.slug} · {unit.year}</li>)}</ul>
      <h5 className="font-medium">{t('schoolReview.weightedRubric')}</h5>
      <ul className="space-y-2">{source.rubric.map(([criterion,weight,descriptor],i)=><li key={i}><strong>{criterion} — {weight}%</strong><p>{descriptor}</p></li>)}</ul>
    </section>}
    <h4 className="mt-5 border-t border-input pt-4 font-semibold">{t(openActivity ? 'schoolReview.openActivity' : 'schoolReview.quiz')}</h4>
    {openActivity ? <p className="mt-2 text-sm text-muted-foreground">{t('schoolReview.openActivityNotice')}</p> : !quiz ? <p role="alert" className="mt-2 text-sm text-destructive">{t('schoolReview.invalidQuiz')}</p> : <ol className="mt-3 space-y-4">{quiz.questions.map(q=><li key={q.id}>
      <p className="font-medium">{q.prompt}</p>
      <ul className="mt-2 space-y-1 text-sm">{q.options.map((option,i)=><li key={i}>{i===q.correct ? <strong>{t('schoolReview.correctAnswer')}: {option}</strong> : option}</li>)}</ul>
      <p className="mt-2 text-sm text-muted-foreground">{q.explanation}</p>
    </li>)}</ol>}
    {item.latest_editorial_note && <blockquote className="mt-5 border-l-2 border-input pl-3 text-sm">{t('schoolReview.previousNote')}: {item.latest_editorial_note}</blockquote>}
    <form aria-busy={mutation.isPending} className="mt-6 space-y-4 border-t border-input pt-4" onSubmit={async event => {
      event.preventDefault();
      if (!eligible || mutation.isPending || submitting.current) return;
      submitting.current = true; onBusyChange(true);
      try {
        await mutation.mutateAsync({ decision, note });
        setNote(''); setConfirmed(false);
      }
      catch { /* Mutation error is rendered below. */ }
      finally { submitting.current = false; onBusyChange(false); }
    }}>
      <fieldset disabled={mutation.isPending} className="space-y-3">
        <legend className="font-semibold">{t('schoolReview.decision')}</legend>
        {decisions.map(value=><label key={value} className="flex min-h-11 items-start gap-3 py-2 text-sm [overflow-wrap:anywhere]">
          <input type="radio" name="school-review-decision" value={value} checked={decision===value}
            disabled={value==='editorial_verified' && !assessmentValid} onChange={()=>{setDecision(value);setConfirmed(false);}} />
          {t('schoolReview.decisions.'+value)}
        </label>)}
        <label className="block text-sm font-medium">{t('schoolReview.note')}
          <textarea className="mt-2 block w-full border border-input bg-background p-3" rows={4} maxLength={2000}
            value={note} onChange={event=>{setNote(event.target.value);setConfirmed(false);}} required minLength={8}/>
        </label>
        <label className="flex min-h-11 items-start gap-3 py-2 text-sm [overflow-wrap:anywhere]"><input type="checkbox" checked={confirmed} onChange={event=>setConfirmed(event.target.checked)} />
          {t('schoolReview.confirm')}
        </label>
      </fieldset>
      {mutation.error && <p role="alert" className="text-sm text-destructive">{t('schoolReview.saveError')}</p>}
      {mutation.isSuccess && <p role="status" className="text-sm">{t('schoolReview.saved')}</p>}
      <Button type="submit" layout="contextual" disabled={!eligible || mutation.isPending}>{t(mutation.isPending?'schoolReview.saving':'schoolReview.save')}</Button>
    </form>
  </section>;
}

/** Private panel only, mounted by the existing authorized editor route. */
export function SchoolEditorialReview({ userId }: { userId: string }) {
  const { t } = useTranslation();
  const [selectedCourse,setSelectedCourse] = useState('');
  const [selectedModule,setSelectedModule] = useState('');
  const [filter,setFilter] = useState('pending');
  const [reviewBusy,setReviewBusy] = useState(false);
  const courses = useSchoolReviewCourses(userId);
  const course = courses.data?.find(c=>c.id===selectedCourse) ?? courses.data?.[0];
  const queue = useSchoolReviewQueue(userId, course?.id, courses.isSuccess);
  const items = queue.isSuccess ? queue.data.filter(item=>filter==='all' || !item.latest_editorial_decision) : [];
  const pilotItems = items.filter(isPilot);
  const otherItems = items.filter(item => !isPilot(item));
  const selected = items.find(item=>item.module_id===selectedModule);
  return <section className="mt-6" aria-labelledby="school-editorial-title">
    <h1 id="school-editorial-title" className="text-3xl font-semibold tracking-tight [overflow-wrap:anywhere] sm:text-4xl">{t('schoolReview.title')}</h1>
    <p className="mt-3 max-w-prose text-sm text-muted-foreground">{t('schoolReview.notice')}</p>
    {courses.isPending && <p role="status" className="mt-5">{t('schoolReview.loading')}</p>}
    {courses.isError && <p role="alert" className="mt-5 text-sm">{t('schoolReview.unavailable')}</p>}
    {courses.isSuccess && !course && <p className="mt-5">{t('schoolReview.empty')}</p>}
    {course && courses.isSuccess && <>
      <div className="mt-5 flex flex-wrap items-end gap-3">
        <label className="grid min-w-0 gap-1 text-sm font-medium">{t('schoolReview.course')}
          <NativeSelect disabled={reviewBusy} value={course.id}
            onChange={event=>{setSelectedCourse(event.target.value);setSelectedModule('');}}>
            {courses.data?.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}
          </NativeSelect>
        </label>
        <Button type="button" layout="contextual" variant="outline" disabled={queue.isFetching || reviewBusy} onClick={()=>void queue.refetch()}>{t('schoolReview.refresh')}</Button>
      </div>
      {queue.isPending && <p role="status" className="mt-5">{t('schoolReview.loading')}</p>}
      {queue.isError && <p role="alert" className="mt-5 border border-input p-4 text-sm">{t('schoolReview.unavailable')}</p>}
      {queue.isSuccess && <>
        <p className="mt-4 text-sm" role="status">{t('schoolReview.count',{ total:queue.data.length,pending:queue.data.filter(item=>!item.latest_editorial_decision).length })}</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="grid min-w-0 gap-1 text-sm font-medium">{t('schoolReview.filter')}
            <NativeSelect disabled={reviewBusy} value={filter}
              onChange={event=>{setFilter(event.target.value);setSelectedModule('');}}>
              <option value="pending">{t('schoolReview.pending')}</option><option value="all">{t('schoolReview.all')}</option>
            </NativeSelect>
          </label>
          <label className="grid min-w-0 gap-1 text-sm font-medium">{t('schoolReview.module')}
            <NativeSelect disabled={reviewBusy} value={selected?.module_id ?? ''}
              onChange={event=>setSelectedModule(event.target.value)}>
              <option value="">{t('schoolReview.chooseModule')}</option>
              {pilotItems.length > 0 && <optgroup label={t('schoolReview.pilotGroup')}>
                {pilotItems.map(item=><option key={item.module_id} value={item.module_id}>{item.school_years.join('/')} — {item.item_title}</option>)}
              </optgroup>}
              {otherItems.length > 0 && <optgroup label={t('schoolReview.otherGroup')}>
                {otherItems.map(item=><option key={item.module_id} value={item.module_id}>{item.school_years.join('/')} — {item.item_title}</option>)}
              </optgroup>}
            </NativeSelect>
          </label>
        </div>
        {!items.length && <p className="mt-5">{t('schoolReview.empty')}</p>}
        {selected && <ReviewForm key={selected.module_id+':'+selected.content_fingerprint} item={selected} userId={userId} onBusyChange={setReviewBusy} />}
      </>}
    </>}
  </section>;
}
