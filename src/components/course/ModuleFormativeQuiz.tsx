import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { FormativeQuiz } from '@/entities/module/formativeQuiz';

/** Local, repeatable self-check. No account, grading, storage or telemetry. */
export function ModuleFormativeQuiz({ quiz }: { quiz: FormativeQuiz }) {
  const { t } = useTranslation();
  const group = useId();
  const [answers, setAnswers] = useState(() => new Map<string, number>());
  const [checked, setChecked] = useState(false);
  const allAnswered = quiz.questions.every(q => answers.has(q.id));
  const score = quiz.questions.filter(q => answers.get(q.id) === q.correct).length;
  return <section aria-labelledby="module-quiz" className="mt-10 border border-input border-t-4 border-t-brand-mint bg-card p-6 sm:p-8">
    <h2 id="module-quiz" tabIndex={-1} className="scroll-mt-28 text-xl font-semibold">{t('studyModules.quiz.title')}</h2>
    <p className="mt-3 text-sm text-muted-foreground">{t('studyModules.quiz.notice')}</p>
    <div className="mt-6 space-y-6">
      {quiz.questions.map((q, index) => <fieldset key={q.id} disabled={checked} className="min-w-0 border border-input p-4">
        <legend className="max-w-full break-words px-1 font-semibold">{index + 1}. {q.prompt}</legend>
        <div className="mt-2 space-y-2">
          {q.options.map((option, i) => <label key={i} className="flex min-h-11 cursor-pointer items-start gap-3 break-words border border-input p-3">
            <input type="radio" name={group + '-' + index} checked={answers.get(q.id) === i}
              onChange={() => setAnswers(previous => new Map(previous).set(q.id, i))} className="mt-1 shrink-0 accent-primary" />
            <span className="min-w-0">{option}</span>
          </label>)}
        </div>
        {checked && <div className="mt-4 space-y-1">
          <p className="font-semibold">{answers.get(q.id) === q.correct ? t('studyModules.quiz.correct') : t('studyModules.quiz.incorrect')}</p>
          <p className="text-sm">{t('studyModules.quiz.answer', { answer: q.options[q.correct] })}</p>
          <p className="text-sm leading-relaxed">{q.explanation}</p>
        </div>}
      </fieldset>)}
    </div>
    <div className="mt-5 flex flex-wrap items-center gap-3">
      {!checked ? <button type="button" disabled={!allAnswered} onClick={() => setChecked(true)}
        className="min-h-11 border border-foreground bg-brand-mint px-4 py-2 font-semibold text-brand-ink disabled:cursor-not-allowed disabled:opacity-50">
        {t('studyModules.quiz.check')}
      </button> : <button type="button" onClick={() => { setAnswers(new Map()); setChecked(false); }}
        className="min-h-11 border border-input px-4 py-2 font-semibold">{t('studyModules.quiz.retry')}</button>}
      <p role="status" className="text-sm font-semibold">{checked ? t('studyModules.quiz.result', { score, total: quiz.questions.length }) : t('studyModules.quiz.answered', { count: answers.size, total: quiz.questions.length })}</p>
    </div>
  </section>;
}
