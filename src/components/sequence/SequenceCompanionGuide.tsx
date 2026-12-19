import { useTranslation } from 'react-i18next';
import { BookOpen } from 'lucide-react';
import type { SequenceCompanionGuide as Guide } from '@/entities/sequence/sequenceCompanion';

export function SequenceCompanionGuide({ guide }: { guide: Guide | 'invalid' }) {
  const { t } = useTranslation();
  return <section aria-label={t('creatorLearning.sequenceLabel')} className="border border-foreground p-6">
    <p className="font-mono text-xs uppercase text-muted-foreground">{t('creatorLearning.sequenceEyebrow')}</p>
    <h2 className="mt-2 text-2xl font-semibold">{t('creatorLearning.sequenceTitle')}</h2>
    {guide === 'invalid' ? <p role="alert" className="mt-4 text-sm">{t('creatorLearning.guideError')}</p>
      : <div className="mt-7 border-t border-input pt-6">
        <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase"><BookOpen className="h-4 w-4" aria-hidden="true" /> {t('creatorLearning.guideEyebrow')}</p>
        <h3 className="mt-3 text-xl font-semibold">{guide.title}</h3>
        {guide.learningGoal && <p className="mt-2 text-sm text-muted-foreground">{guide.learningGoal}</p>}
        {!!guide.guidingQuestions.length && <>
          <h4 className="mt-5 font-semibold">{t('creatorLearning.guidingQuestions')}</h4>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm">
            {guide.guidingQuestions.map((question, index) => <li key={index}>{question}</li>)}
          </ol>
        </>}
        {guide.activity && <p className="mt-5 text-sm"><strong>{t('creatorLearning.activity')}</strong> {guide.activity}</p>}
        {guide.deliverable && <p className="mt-2 text-sm"><strong>{t('creatorLearning.deliverable')}</strong> {guide.deliverable}</p>}
        <p className="mt-5 text-xs text-muted-foreground">
          {t(guide.teacherApproved ? 'creatorLearning.guideSourceNotice' : 'creatorLearning.guideNotice')}
        </p>
      </div>}
  </section>;
}
