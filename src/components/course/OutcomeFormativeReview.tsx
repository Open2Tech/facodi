import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { OutcomeFormativeReview as Review } from '@/entities/course/outcomeFormativeReview';

export function OutcomeFormativeReview({ review }: { review: Review }) {
  const { t } = useTranslation();
  const [checked, setChecked] = useState<ReadonlySet<number>>(() => new Set());
  return (
    <details className="mt-3 rounded-md border border-input bg-background">
      <summary className="min-h-11 cursor-pointer px-3 py-3 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">
        {t('studyModules.selfReview')}
      </summary>
      <div className="space-y-3 border-t border-input p-3">
        <p className="text-xs text-muted-foreground">{t('studyModules.outcomeReview.notice')}</p>
        <p role="status" className="text-xs font-medium tabular-nums">
          {t('studyModules.outcomeReview.checked', { count: checked.size, total: review.criteria.length })}
        </p>
        <div className="space-y-1">
          {review.criteria.map((criterion, index) => (
            <label key={criterion} className="flex min-h-11 cursor-pointer items-start gap-3 rounded-sm px-1 py-2 text-sm leading-relaxed">
              <input
                type="checkbox"
                checked={checked.has(index)}
                onChange={event => {
                  const value = event.currentTarget.checked;
                  setChecked(previous => {
                    const next = new Set(previous);
                    if (value) next.add(index);
                    else next.delete(index);
                    return next;
                  });
                }}
                className="mt-1 h-4 w-4 shrink-0 accent-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
              />
              <span className="min-w-0 break-words">{criterion}</span>
            </label>
          ))}
        </div>
        <details className="rounded-sm border border-input">
          <summary className="min-h-11 cursor-pointer px-3 py-3 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">
            {t('studyModules.outcomeReview.workedCheck')}
          </summary>
          <p className="whitespace-pre-wrap break-words border-t border-input px-3 py-3 text-sm leading-relaxed">{review.workedCheck}</p>
        </details>
      </div>
    </details>
  );
}
