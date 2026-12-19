import { useState } from 'react';
import { BookOpenCheck, RotateCcw, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { LessonCheckpoint } from './LessonCheckpoint';
import { courseReviewQuestions, readerPath, summarizeReview, type ReviewQuestion } from '@/entities/course/lessonReader';
import type { ReviewSummary } from '@/entities/course/course.types';
import type { LinkedCatalogAsset } from '@/features/courses/queries/useLinkedCatalogAssets';

type SaveProps = { onFinished?: (summary: ReviewSummary) => void; saveStatus?: 'idle' | 'pending' | 'success' | 'error'; onReset?: () => void };
function ReviewSession({ questions, language, courseSlug, hidden, onFinished, saveStatus, onReset }: { questions: ReviewQuestion[]; language: string; courseSlug: string; hidden: boolean } & SaveProps) {
  const { t } = useTranslation(undefined, { lng: language });
  const [index, setIndex] = useState(0);
  const [firstAttempts, setFirstAttempts] = useState<Record<string, boolean>>({});
  const [finished, setFinished] = useState(false);
  const [round, setRound] = useState(0);
  const active = questions[index];
  const correct = questions.filter(q => firstAttempts[q.id] === true).length;
  const answered = questions.filter(q => Object.prototype.hasOwnProperty.call(firstAttempts, q.id)).length;
  const missed = questions.filter(q => firstAttempts[q.id] === false);
  const restart = () => { onReset?.(); setFirstAttempts({}); setIndex(0); setFinished(false); setRound(value => value + 1); };
  const save = () => {
    const summary = summarizeReview(questions.map(q => q.id), firstAttempts);
    if (summary) onFinished?.(summary);
  };
  return <div hidden={hidden} className="space-y-4">
    {finished ? <div className="space-y-4">
      <div role="status" className="rounded border border-input bg-muted/40 p-4">
        <h3 className="text-lg font-bold">{t('reader.review.result')}</h3>
        <p className="mt-2 text-sm">{t('reader.review.firstAttempt')}: <strong>{correct}/{questions.length}</strong></p>
      </div>
      {missed.length > 0 ? <div><h4 className="mb-2 font-semibold">{t('reader.review.topics')}</h4>
        <ul className="space-y-2">{missed.map(q => <li key={q.id}>
          <Link className="inline-flex items-center gap-2 text-sm underline underline-offset-4" to={readerPath(courseSlug, q.lesson)}>{q.title}<ArrowRight size={14} aria-hidden="true" /></Link>
        </li>)}</ul>
      </div> : <p className="text-sm">{t('reader.review.allCorrect')}</p>}
      {onFinished && <div className="text-sm" aria-live="polite">
        {saveStatus === 'pending' ? t('reader.review.saving') : saveStatus === 'success' ? t('reader.review.saved') : saveStatus === 'error' ? <button type="button" className="underline" onClick={save}>{t('reader.review.saveError')}</button> : null}
      </div>}
      <Button type="button" variant="outline" disabled={saveStatus === 'pending'} onClick={restart}><RotateCcw size={16} aria-hidden="true" />{t('reader.review.retry')}</Button>
    </div> : active && <>
      <div className="space-y-1">
        <div className="flex flex-wrap justify-between gap-2 text-sm text-muted-foreground"><span>{t('reader.review.question', { current: index + 1, total: questions.length })}</span><span>{active.title}</span></div>
        <progress className="h-2 w-full accent-foreground" value={answered} max={questions.length} aria-label={t('reader.review.title')} />
      </div>
      <LessonCheckpoint key={round + ':' + active.id} checkpoint={active.checkpoint} language={language} onChecked={result => setFirstAttempts(previous => Object.prototype.hasOwnProperty.call(previous, active.id) ? previous : { ...previous, [active.id]: result })} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link to={readerPath(courseSlug, active.lesson)} className="text-sm underline underline-offset-4">{t('reader.review.revisit')}</Link>
        <Button type="button" disabled={!Object.prototype.hasOwnProperty.call(firstAttempts, active.id)} onClick={() => { if (index + 1 === questions.length) { setFinished(true); save(); } else setIndex(value => value + 1); }}>
          {index + 1 === questions.length ? t('reader.review.finish') : t('reader.review.next')}<ArrowRight size={16} aria-hidden="true" />
        </Button>
      </div>
    </>}
  </div>;
}

export function CourseReview({ modules, courseSlug, language, ...saveProps }: { modules: LinkedCatalogAsset[]; courseSlug: string; language: string } & SaveProps) {
  const { t } = useTranslation(undefined, { lng: language });
  const [questions, setQuestions] = useState<ReviewQuestion[] | null>(null);
  const [open, setOpen] = useState(false);
  const available = courseReviewQuestions(modules);
  if (!available.length && !questions) return null;
  return <section className="mb-5 rounded-lg border border-input bg-card p-4 space-y-3" aria-label={t('reader.review.title')}>
    <div className="flex flex-col items-start gap-3 md:flex-row md:items-center md:justify-between">
      <div className="min-w-0 md:flex-1"><h2 className="flex items-center gap-2 font-semibold"><BookOpenCheck size={18} aria-hidden="true" />{t('reader.review.title')}</h2><p className="mt-1 text-sm text-muted-foreground">{t('reader.review.intro')} · {t('reader.review.questions', { count: available.length })}</p></div>
      <Button type="button" variant="outline" className="min-h-11 w-full md:w-auto" aria-expanded={open} onClick={() => { if (!questions) setQuestions(available); setOpen(value => !value); }}>{open ? t('reader.review.hide') : questions ? t('reader.review.resume') : t('reader.review.begin')}</Button>
    </div>
    {questions && <ReviewSession questions={questions} language={language} courseSlug={courseSlug} hidden={!open} {...saveProps} />}
  </section>;
}
