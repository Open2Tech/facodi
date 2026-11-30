import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ArrowRight, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { DIGITAL_CONFIDENCE_V1, scoreAssessment, type AssessmentPhase, type Score } from '@/entities/impact/assessment';

const instrument = DIGITAL_CONFIDENCE_V1;
const scores = [1, 2, 3, 4, 5] as const;
type QuestionKey = typeof instrument.questionKeys[number];

/** Preview only: ephemeral state, no account, network, storage or submission.
 * Keep out of live routes until the pilot's collection and privacy gates pass.
 */
export function DigitalConfidencePreview({ phase = 'entry' }: { phase?: AssessmentPhase }) {
  return <PreviewSession key={phase} phase={phase} />;
}

function PreviewSession({ phase }: { phase: AssessmentPhase }) {
  const { t, i18n } = useTranslation();
  const id = useId();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Partial<Record<QuestionKey, Score | null>>>({});
  const result = scoreAssessment(instrument, {
    instrumentKey: instrument.key, instrumentVersion: instrument.version, phase,
    answers,
  });
  const question = instrument.questionKeys[step];
  const finished = step === instrument.questionKeys.length;
  const numberFormat = new Intl.NumberFormat(i18n.resolvedLanguage || 'pt', { maximumFractionDigits: 2 });
  const reset = () => { setAnswers({}); setStep(0); };
  return <section aria-labelledby={id + '-title'} className="min-w-0 border border-foreground bg-background">
    <header className="border-b border-foreground border-t-4 border-t-brand-cyan bg-muted p-5 sm:p-7">
      <p className="font-mono text-xs font-medium uppercase tracking-wide text-muted-foreground">{t('impactAssessment.preview')}</p>
      <h2 id={id + '-title'} className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">{t('impactAssessment.title')}</h2>
      <p className="mt-2 max-w-prose text-sm text-muted-foreground">{t('impactAssessment.description')}</p>
      <p className="mt-4 text-sm font-medium">{t('impactAssessment.phases.' + phase)}</p>
    </header>
    <div className="space-y-5 p-5 sm:p-7">
      <div className="space-y-2">
        <p aria-live="polite" className="text-sm text-muted-foreground">{t('impactAssessment.answered', { answered: result.answered, total: result.total })}</p>
        <Progress aria-label={t('impactAssessment.progress')} value={result.answered / result.total * 100} />
      </div>
      {finished ? <div className="space-y-3 border-l-4 border-brand-mint bg-muted p-4" aria-live="polite">
        <h3 className="text-lg font-semibold">{t('impactAssessment.summary')}</h3>
        <p className="text-3xl font-semibold tabular-nums">{result.mean === null ? '—' : numberFormat.format(result.mean) + ' / 5'}</p>
        <p className="text-sm text-muted-foreground">{t(result.complete ? 'impactAssessment.complete' : 'impactAssessment.partial')}</p>
        <p className="text-sm">{t('impactAssessment.selfReport')}</p>
      </div> : <fieldset key={question} className="min-w-0 space-y-3">
        <legend className="mb-2 text-lg font-semibold">{step + 1}. {t('impactAssessment.questions.' + question)}</legend>
        {scores.map(score => <label key={score} className="flex min-h-11 cursor-pointer items-center gap-3 border border-input p-3 text-sm has-[:checked]:border-foreground has-[:checked]:bg-muted">
          <input type="radio" name={id + '-' + question} value={score} aria-label={score + ' ' + t('impactAssessment.scale.' + score)} checked={answers[question] === score}
            onChange={() => setAnswers(old => ({ ...old, [question]: score }))} className="size-4 shrink-0 accent-primary" />
          <span className="font-mono font-semibold">{score}</span><span>{t('impactAssessment.scale.' + score)}</span>
        </label>)}
        <label className="flex min-h-11 cursor-pointer items-center gap-3 border border-input p-3 text-sm has-[:checked]:bg-muted">
          <input type="radio" name={id + '-' + question} value="skip" checked={answers[question] === null}
            onChange={() => setAnswers(old => ({ ...old, [question]: null }))} className="size-4 shrink-0 accent-primary" />
          {t('impactAssessment.skip')}
        </label>
      </fieldset>}
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" disabled={step === 0} onClick={() => setStep(s => s - 1)}><ArrowLeft aria-hidden="true" />{t('impactAssessment.back')}</Button>
        {!finished && <Button type="button" onClick={() => setStep(s => s + 1)}>{t(step === result.total - 1 ? 'impactAssessment.finish' : 'impactAssessment.next')}<ArrowRight aria-hidden="true" /></Button>}
        <Button type="button" variant="ghost" onClick={reset}><RotateCcw aria-hidden="true" />{t('impactAssessment.reset')}</Button>
      </div>
    </div>
  </section>;
}
