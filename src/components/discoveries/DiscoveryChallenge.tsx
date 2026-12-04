import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Lightbulb } from 'lucide-react';
import type { CourseDiscovery } from '@/features/discoveries/catalog';
import { challengeAnswers, type ChallengeOption } from '@/features/discoveries/challenges';
import { cn } from '@/lib/utils';

/** Optional practice; never records grades, progress or additional rewards. */
export function DiscoveryChallenge({ discovery }: { discovery: CourseDiscovery }) {
  const { t } = useTranslation();
  const [selected, setSelected] = useState<ChallengeOption | null>(null);
  const answer = challengeAnswers[discovery];
  if (!answer) return null;
  const key = 'discoveries.challenges.' + discovery;
  const correct = selected === answer;
  return <details className="mt-3 border border-input bg-background text-sm">
    <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 py-2 font-semibold focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
      <Lightbulb className="size-4 shrink-0" aria-hidden="true" />{t('discoveries.challengeAction')}
    </summary>
    <fieldset className="min-w-0 space-y-3 border-t border-input p-3">
      <legend className="sr-only">{t(key + '.question')}</legend>
      <p className="font-medium">{t(key + '.question')}</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {(['a', 'b'] as const).map(option => <button key={option} type="button" aria-pressed={selected === option}
          className={cn('min-h-11 min-w-0 break-words border px-3 py-2 text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
            selected === option ? correct ? 'border-foreground bg-brand-mint text-brand-ink' : 'border-foreground bg-muted' : 'border-input bg-card hover:bg-muted')}
          onClick={() => setSelected(option)}>{t(key + '.' + option)}</button>)}
      </div>
      <p role="status" className="text-sm leading-relaxed">{selected && (correct ? <><Check className="mr-1 inline size-4" aria-hidden="true" />{t('discoveries.challengeCorrect')} {t(key + '.explanation')}</> : t('discoveries.challengeRetry'))}</p>
    </fieldset>
  </details>;
}
