import { useState } from 'react';
import { BookOpenCheck, RotateCcw, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { LessonCheckpoint } from './LessonCheckpoint';
import { readCheckpoint, readerPath, type LessonCheckpoint as Checkpoint } from '@/entities/course/lessonReader';
import { summarizeReview, type ReviewSummary } from '@/features/courses/queries/useCommunityReviewResults';
import type { LinkedCatalogAsset } from '@/features/courses/queries/useLinkedCatalogAssets';

type ReviewQuestion = { id: string; title: string; lesson: number; checkpoint: Checkpoint };

export function courseReviewQuestions(modules: LinkedCatalogAsset[]): ReviewQuestion[] {
  return modules.flatMap((module, index) => {
    const checkpoint = readCheckpoint(module.metadata ?? null);
    return checkpoint ? [{ id: module.id, title: module.title.replace(/^\d+\s*·\s*/, ''), lesson: index + 1, checkpoint }] : [];
  });
}

const copy = {
  pt: { title: 'Rever conhecimentos', intro: 'Revê as perguntas do percurso, ao teu ritmo. Esta revisão não altera o progresso das aulas.', begin: 'Começar revisão', hide: 'Ocultar revisão', resume: 'Retomar revisão', question: 'Pergunta', first: 'Respostas certas à primeira tentativa', next: 'Próxima pergunta', finish: 'Ver resultado', result: 'Revisão concluída', retry: 'Recomeçar revisão', revisit: 'Rever aula', reviewTopics: 'Temas a rever', allCorrect: 'Acertaste todas as perguntas à primeira tentativa.', questions: 'perguntas' },
  en: { title: 'Review your knowledge', intro: 'Review the pathway questions at your own pace. This review does not change lesson progress.', begin: 'Start review', hide: 'Hide review', resume: 'Resume review', question: 'Question', first: 'Correct on the first attempt', next: 'Next question', finish: 'View results', result: 'Review complete', retry: 'Restart review', revisit: 'Revisit lesson', reviewTopics: 'Topics to revisit', allCorrect: 'You answered every question correctly on the first attempt.', questions: 'questions' },
};

type SaveProps = { onFinished?: (summary: ReviewSummary) => void; saveStatus?: 'idle' | 'pending' | 'success' | 'error'; onReset?: () => void };
function ReviewSession({ questions, language, courseSlug, hidden, onFinished, saveStatus, onReset }: { questions: ReviewQuestion[]; language: string; courseSlug: string; hidden: boolean } & SaveProps) {
  const t = copy[language === 'pt' ? 'pt' : 'en'];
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
        <h3 className="text-lg font-bold">{t.result}</h3>
        <p className="mt-2 text-sm">{t.first}: <strong>{correct}/{questions.length}</strong></p>
      </div>
      {missed.length > 0 ? <div><h4 className="mb-2 font-semibold">{t.reviewTopics}</h4>
        <ul className="space-y-2">{missed.map(q => <li key={q.id}>
          <Link className="inline-flex items-center gap-2 text-sm underline underline-offset-4" to={readerPath(courseSlug, q.lesson)}>{q.title}<ArrowRight size={14} aria-hidden="true" /></Link>
        </li>)}</ul>
      </div> : <p className="text-sm">{t.allCorrect}</p>}
      {onFinished && <div className="text-sm" aria-live="polite">
        {saveStatus === 'pending' ? (language === 'pt' ? 'A guardar resultado…' : 'Saving result…') : saveStatus === 'success' ? (language === 'pt' ? 'Resultado guardado no dashboard.' : 'Result saved to dashboard.') : saveStatus === 'error' ? <button type="button" className="underline" onClick={save}>{language === 'pt' ? 'Não foi possível guardar. Tentar novamente.' : 'Could not save. Try again.'}</button> : null}
      </div>}
      <Button type="button" variant="outline" disabled={saveStatus === 'pending'} onClick={restart}><RotateCcw size={16} aria-hidden="true" />{t.retry}</Button>
    </div> : active && <>
      <div className="space-y-1">
        <div className="flex flex-wrap justify-between gap-2 text-sm text-muted-foreground"><span>{t.question} {index + 1}/{questions.length}</span><span>{active.title}</span></div>
        <progress className="h-2 w-full accent-foreground" value={answered} max={questions.length} aria-label={t.title} />
      </div>
      <LessonCheckpoint key={round + ':' + active.id} checkpoint={active.checkpoint} language={language} onChecked={result => setFirstAttempts(previous => Object.prototype.hasOwnProperty.call(previous, active.id) ? previous : { ...previous, [active.id]: result })} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link to={readerPath(courseSlug, active.lesson)} className="text-sm underline underline-offset-4">{t.revisit}</Link>
        <Button type="button" disabled={!Object.prototype.hasOwnProperty.call(firstAttempts, active.id)} onClick={() => { if (index + 1 === questions.length) { setFinished(true); save(); } else setIndex(value => value + 1); }}>
          {index + 1 === questions.length ? t.finish : t.next}<ArrowRight size={16} aria-hidden="true" />
        </Button>
      </div>
    </>}
  </div>;
}

export function CourseReview({ modules, courseSlug, language, ...saveProps }: { modules: LinkedCatalogAsset[]; courseSlug: string; language: string } & SaveProps) {
  const t = copy[language === 'pt' ? 'pt' : 'en'];
  const [questions, setQuestions] = useState<ReviewQuestion[] | null>(null);
  const [open, setOpen] = useState(false);
  const available = courseReviewQuestions(modules);
  if (!available.length && !questions) return null;
  return <section className="mb-5 rounded-lg border border-input bg-card p-4 space-y-3" aria-label={t.title}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0 flex-1"><h2 className="flex items-center gap-2 font-semibold"><BookOpenCheck size={18} aria-hidden="true" />{t.title}</h2><p className="mt-1 text-sm text-muted-foreground">{t.intro} · {available.length} {t.questions}</p></div>
      <Button type="button" variant="outline" aria-expanded={open} onClick={() => { if (!questions) setQuestions(available); setOpen(value => !value); }}>{open ? t.hide : questions ? t.resume : t.begin}</Button>
    </div>
    {questions && <ReviewSession questions={questions} language={language} courseSlug={courseSlug} hidden={!open} {...saveProps} />}
  </section>;
}
