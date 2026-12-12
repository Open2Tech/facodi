import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight, CheckCircle2 } from 'lucide-react';
import { buildRoadmap, completionCount, localDate } from '@/entities/barbarizador/barbarizador';
import type { Barbarizador } from '@/entities/barbarizador/barbarizador.api';
import { sequenceInUnitPath, unitPath } from '@/entities/course/course.paths';
import { useUnitSequences } from '@/features/sequences/useSequences';
import { Button } from '@/components/ui/button';
import { PageState } from '@/components/layout/PageState';

export function BarbarizadorRoadmap({ plan, pending, onChange }: {
  plan: Barbarizador; pending: boolean; onChange: (changes: { completed_steps?: string[]; archived_at?: string | null }) => void;
}) {
  const { t, i18n } = useTranslation();
  const unit = plan.unit;
  const sequences = useUnitSequences(unit?.courseSlug ?? '', unit?.slug ?? '');
  const steps = buildRoadmap(plan.start_date, plan.target_date, plan.sequence_ids);
  const done = completionCount(steps, plan.completed_steps);
  const next = steps.find(step => !plan.completed_steps.includes(step.key));
  const formatter = new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: 'medium', timeZone: 'UTC' });
  const date = (value: string) => formatter.format(new Date(value + 'T00:00:00Z'));
  const unitHref = unit ? unitPath(unit.courseSlug, unit.slug) : null;
  return <section className="min-w-0 border border-foreground bg-card">
    <header className="border-b border-foreground bg-brand-pink p-5 text-brand-ink sm:p-7">
      <p className="font-mono text-xs font-semibold uppercase tracking-wider">{t('barbarizador.roadmap')}</p>
      <h2 className="mt-2 break-words text-2xl font-semibold sm:text-3xl">{plan.goal}</h2>
      {unit && unitHref && <Link className="mt-2 inline-flex items-center gap-1 text-sm underline underline-offset-4" to={unitHref}>{unit.title} <ArrowUpRight className="size-4 shrink-0" aria-hidden="true" /></Link>}
      <p className="mt-4 font-mono text-xs">{t('barbarizador.deadline')}: <time dateTime={plan.target_date}>{date(plan.target_date)}</time></p>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm font-semibold"><span>{t('barbarizador.progress', { done, total: steps.length })}</span><span>{Math.round(done / steps.length * 100)}%</span></div>
      <progress className="mt-2 h-3 w-full accent-brand-ink" value={done} max={steps.length} aria-label={t('barbarizador.progress', { done, total: steps.length })} />
    </header>
    <div className="space-y-4 p-5 sm:p-7">
      {plan.archived_at ? <p className="text-sm font-semibold">{t('barbarizador.archived')}</p> : done === steps.length ? <p className="flex items-center gap-2 font-semibold"><CheckCircle2 className="size-5" aria-hidden="true" />{t('barbarizador.finished')}</p> : plan.target_date < localDate() ? <p className="text-sm font-semibold text-muted-foreground">{t('barbarizador.overdue')}</p> : null}
      {!unit && <p role="status" className="text-sm text-muted-foreground">{t('barbarizador.unitUnavailable')}</p>}
      {unit && sequences.isError && <PageState compact level="h3" title={t('common.error')} description={sequences.error.message} retry={() => void sequences.refetch()} />}
      <ol className="divide-y divide-border border-y border-border">
        {steps.map((step, index) => {
          const sequence = step.kind === 'sequence' ? sequences.data?.find(s => s.id === step.key && s.itemCount > 0) : undefined;
          const checked = plan.completed_steps.includes(step.key);
          const title = step.kind === 'sequence' ? sequence?.title ?? t(unit && sequences.isPending ? 'common.loading' : 'barbarizador.sequenceUnavailable') : t('barbarizador.steps.' + step.kind);
          const href = step.kind === 'sequence' ? (sequence && unit ? sequenceInUnitPath(sequence.slug, unit.courseSlug, unit.slug) : null) : unitHref;
          return <li key={step.key} className="grid grid-cols-[auto_1fr] items-start gap-x-3 gap-y-1 py-4">
            <label className="contents">
              <input aria-label={title} className="mt-1 size-5 accent-primary" type="checkbox" checked={checked} disabled={pending || Boolean(plan.archived_at)} onChange={event => onChange({ completed_steps: event.target.checked ? [...new Set([...plan.completed_steps, step.key])] : plan.completed_steps.filter(key => key !== step.key) })} />
              <span className="min-w-0 break-words font-semibold">{index + 1}. {title}</span>
            </label>
            <div className="col-start-2 min-w-0 space-y-2 text-sm text-muted-foreground">
              <p className="flex flex-wrap gap-2"><time dateTime={step.date}>{date(step.date)}</time>{next?.key === step.key && !plan.archived_at && <span className="border border-foreground bg-brand-mint px-2 font-mono text-xs font-semibold text-brand-ink">{t('barbarizador.next')}</span>}</p>
              <p>{t('barbarizador.instructions.' + step.kind)}</p>
              {href && <Link to={href} className="inline-flex items-center gap-1 font-semibold text-foreground underline underline-offset-4">{t('barbarizador.openMaterial')}<ArrowUpRight className="size-4" aria-hidden="true" /></Link>}
            </div>
          </li>;
        })}
      </ol>
      <p className="text-xs text-muted-foreground">{t('barbarizador.selfDeclared')}</p>
      <Button variant="outline" type="button" disabled={pending} onClick={() => onChange({ archived_at: plan.archived_at ? null : new Date().toISOString() })}>{t(plan.archived_at ? 'barbarizador.restore' : 'barbarizador.archive')}</Button>
    </div>
  </section>;
}
