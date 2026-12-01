import { StudyReferenceText } from '@/components/course/StudyReferenceText';
import { useTranslation } from 'react-i18next';

/** Native disclosure: keeps the answer out of sight until the learner chooses to review. */
export function ModuleSelfReview({ criteria, solution }: { criteria?: string | null; solution?: string | null }) {
  const { t } = useTranslation();
  if (!criteria && !solution) return null;
  return <details className="mt-6 border border-input bg-background">
    <summary className="min-h-11 cursor-pointer px-4 py-3 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">
      {t('studyModules.selfReview')}
    </summary>
    <div className="space-y-4 border-t border-input px-4 py-4">
      {solution && <div>
        <h3 className="text-sm font-semibold">{t('studyModules.workedSolution')}</h3>
        <p className="mt-2 whitespace-pre-wrap leading-relaxed"><StudyReferenceText text={solution} /></p>
      </div>}
      {criteria && <p className="whitespace-pre-wrap leading-relaxed"><StudyReferenceText text={criteria} /></p>}
    </div>
  </details>;
}
