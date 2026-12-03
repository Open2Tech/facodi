import { Check, RotateCcw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { learningActionClass } from '@/components/layout/learningActionClass';

export function CurricularCompletionButton({ title, completed, disabled, working, onToggle }: {
  title: string; completed: boolean; disabled: boolean; working: boolean; onToggle: () => void;
}) {
  const { t } = useTranslation();
  const label = t(completed ? 'ifesProgress.reopen' : 'ifesProgress.complete');
  return <button type="button" aria-pressed={completed} aria-label={title + ' · ' + label}
    aria-busy={working} disabled={disabled || working} className={learningActionClass('secondary')} onClick={onToggle}>
    {completed ? <RotateCcw className="h-4 w-4" aria-hidden="true" /> : <Check className="h-4 w-4" aria-hidden="true" />}
    {working ? t('common.working') : label}
  </button>;
}
