import { Check, RotateCcw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';

export function CurricularCompletionButton({ title, completed, disabled, working, onToggle }: {
  title: string; completed: boolean; disabled: boolean; working: boolean; onToggle: () => void;
}) {
  const { t } = useTranslation();
  const label = t(completed ? 'ifesProgress.reopen' : 'ifesProgress.complete');
  return <Button type="button" aria-pressed={completed} aria-label={title + ' · ' + label}
    aria-busy={working} disabled={disabled || working} layout="contextual" variant="outline" onClick={onToggle}>
    {completed ? <RotateCcw className="h-4 w-4" aria-hidden="true" /> : <Check className="h-4 w-4" aria-hidden="true" />}
    {working ? t('common.working') : label}
  </Button>;
}
