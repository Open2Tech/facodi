import { useTranslation } from 'react-i18next';
import { Clock, Signal } from 'lucide-react';
import { LearningFacts, type LearningFact } from '@/components/layout/LearningFacts';
import { parseStudyEstimate } from '@/entities/module/studyEstimate';

export function ModuleStudyEstimate({ metadata }: { metadata: unknown }) {
  const { t } = useTranslation();
  const estimate = parseStudyEstimate(metadata);
  if (!estimate) return null;

  const facts: LearningFact[] = [];
  if (estimate.minutes !== undefined) {
    facts.push({ key: 'duration', label: t('studyModules.estimate.duration'), value: t('studyModules.estimate.minutes', { count: estimate.minutes }), icon: Clock });
  }
  if (estimate.difficulty !== undefined) {
    facts.push({ key: 'difficulty', label: t('studyModules.estimate.difficulty'), value: t(`studyModules.estimate.levels.${estimate.difficulty}`), icon: Signal });
  }

  return <div>
    <LearningFacts facts={facts} layout="grid" />
    <p className="mt-2 text-xs text-muted-foreground">{t('studyModules.estimate.notice')}</p>
  </div>;
}
