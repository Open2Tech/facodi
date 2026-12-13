import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { Plus, Target } from 'lucide-react';
import { PageSeo } from '@/components/layout/PageSeo';
import { PageState } from '@/components/layout/PageState';
import { Button } from '@/components/ui/button';
import { BarbarizadorForm } from '@/components/barbarizador/BarbarizadorForm';
import { BarbarizadorRoadmap } from '@/components/barbarizador/BarbarizadorRoadmap';
import { useBarbarizadores } from '@/features/barbarizador/useBarbarizadores';

export default function Barbarizador() {
  const [params] = useSearchParams();
  const course = params.get('course') ?? '';
  const unit = params.get('unit') ?? '';
  return <BarbarizadorWorkspace key={JSON.stringify([course, unit])} course={course} unit={unit} />;
}

function BarbarizadorWorkspace({ course, unit }: { course: string; unit: string }) {
  const { t } = useTranslation();
  const { query, create, update, enabled } = useBarbarizadores();
  const [active, setActive] = useState<string | null>(null);
  const [creating, setCreating] = useState(Boolean(course || unit));
  const plans = query.data ?? [];
  const selected = plans.find(plan => plan.id === active) ?? plans.find(plan => !plan.archived_at);
  const showForm = creating || (query.isSuccess && !selected);
  const busy = create.isPending || update.isPending;
  return <article className="space-y-6">
    <PageSeo title={t('barbarizador.title')} description={t('barbarizador.description')} path="/my/barbarizadores" noindex />
    <header className="border border-foreground border-t-4 border-t-brand-pink bg-card p-6 sm:p-8">
      <p className="flex items-center gap-2 font-mono text-sm font-semibold uppercase"><Target className="size-5" aria-hidden="true" />{t('barbarizador.title')}</p>
      <h1 className="mt-3 max-w-3xl text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">{t('barbarizador.headline')}</h1>
      <p className="mt-3 max-w-prose text-lg text-muted-foreground">{t('barbarizador.description')}</p>
    </header>
    {!enabled ? <PageState title={t('access.denied')} description={t('barbarizador.accountRequired')} /> : <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
      <aside className="min-w-0 border border-foreground bg-card p-5">
        <h2 className="text-xl font-semibold">{t('barbarizador.myPlans')}</h2>
        <Button className="mt-4 w-full" type="button" disabled={busy} variant={showForm ? 'default' : 'outline'} onClick={() => { setCreating(true); create.reset(); update.reset(); }}><Plus aria-hidden="true" />{t('barbarizador.create')}</Button>
        {(query.isPending || query.isFetching) && <PageState compact loading />}
        {query.isError && <PageState compact level="h3" title={t('common.error')} description={query.error.message} retry={() => void query.refetch()} />}
        {query.isSuccess && !query.isFetching && plans.length === 0 && <p className="mt-4 text-sm text-muted-foreground">{t('barbarizador.empty')}</p>}
        <ul className="mt-4 divide-y divide-border">
          {plans.map(plan => <li key={plan.id}><button className="block w-full break-words px-2 py-3 text-left hover:bg-muted aria-[pressed=true]:bg-brand-pink/20" type="button" disabled={busy} aria-pressed={!showForm && selected?.id === plan.id} onClick={() => { setActive(plan.id); setCreating(false); create.reset(); update.reset(); }}>
            <span className="block font-semibold">{plan.goal}</span>
            {plan.archived_at && <span className="text-xs text-muted-foreground">{t('barbarizador.archived')}</span>}
          </button></li>)}
        </ul>
      </aside>
      <div className="min-w-0 space-y-4">
        {create.error && <p role="alert" className="border border-destructive p-3 text-sm text-destructive">{create.error.message}</p>}
        {update.error && <p role="alert" className="border border-destructive p-3 text-sm text-destructive">{update.error.message}</p>}
        {showForm ? <BarbarizadorForm initialCourse={course} initialUnit={unit} pending={create.isPending} onCreate={input => create.mutate(input, { onSuccess: plan => { setActive(plan.id); setCreating(false); } })} /> : selected && <BarbarizadorRoadmap key={selected.id} plan={selected} pending={update.isPending} onChange={changes => update.mutate({ plan: selected, changes })} />}
      </div>
    </div>}
  </article>;
}
