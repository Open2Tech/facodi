import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlaskConical } from 'lucide-react';
import type { CourseDiscovery } from '@/features/discoveries/catalog';
import { discoveryExperiments, discoveryExperimentTranslationKey, hasDiscoveryExperiment, type ExperimentId } from '@/features/discoveries/experiments';

function ExperimentPanel({ id }: { id: ExperimentId }) {
  const { t, i18n } = useTranslation();
  const inputId = useId();
  const model = discoveryExperiments[id];
  const [value, setValue] = useState(model.initial);
  const key = 'discoveryExperiments.' + discoveryExperimentTranslationKey(id);
  const format = new Intl.NumberFormat(i18n.resolvedLanguage, { maximumFractionDigits: 2 });
  const results = model.values(value);

  return <details className="mt-3 border border-input bg-background text-sm">
    <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 py-2 font-semibold focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
      <FlaskConical className="size-4 shrink-0" aria-hidden="true" />{t('discoveryExperiments.action')}
    </summary>
    <div className="min-w-0 space-y-3 border-t border-input p-3">
      <p className="font-semibold">{t(key + '.title')}</p>
      <label htmlFor={inputId} className="block font-medium">{t(key + '.input')}: <span className="tabular-nums">{format.format(value)}</span></label>
      <input id={inputId} type="range" min={model.min} max={model.max} step={model.step} value={value}
        onChange={event => setValue(event.currentTarget.valueAsNumber)} className="min-h-11 w-full cursor-pointer accent-primary focus-visible:ring-2 focus-visible:ring-ring" />
      <div aria-live="polite" aria-atomic="true" className="space-y-3">
        {(['first', 'second'] as const).map((metric, index) => <div key={metric} className="space-y-1">
          <div className="flex flex-wrap items-baseline justify-between gap-x-2">
            <span className="min-w-0 break-words">{t(key + '.' + metric)}</span>
            <strong className="tabular-nums">{format.format(results[index])}</strong>
          </div>
          <div aria-hidden="true" className="h-3 border border-foreground bg-muted">
            <div className={index === 0 ? 'h-full bg-primary' : 'h-full bg-brand-mint'} style={{ width: (100 * results[index] / model.scale) + '%' }} />
          </div>
        </div>)}
      </div>
      <p className="leading-relaxed text-muted-foreground">{t(key + '.explanation')}</p>
      <button type="button" onClick={() => setValue(model.initial)} className="min-h-11 border border-input px-3 font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">{t('discoveryExperiments.reset')}</button>
      <p className="text-xs text-muted-foreground">{t('discoveryExperiments.notice')}</p>
    </div>
  </details>;
}

/** Optional local exploration; discovery rewards and learning progress are untouched. */
export function DiscoveryExperiment({ discovery }: { discovery: CourseDiscovery }) {
  return hasDiscoveryExperiment(discovery) ? <ExperimentPanel key={discovery} id={discovery} /> : null;
}
