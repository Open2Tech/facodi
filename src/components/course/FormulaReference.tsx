import { useState } from 'react';
import { useFormulaMathSnapshot } from '@/features/modules/useModules';
import { FormulaMath } from './FormulaMath';
import { useTranslation } from 'react-i18next';
import { NativeSelect } from '@/components/ui/native-select';
import { LearningSectionHeading } from '@/components/layout/LearningDetailHeader';
import { filterFormulas, type Formula } from '@/entities/module/formulas';

export function FormulaReference({ formulas }: { formulas: Formula[] }) {
  const { t } = useTranslation();
  const [{ search, category }, setFilters] = useState({ search: '', category: '' });
  const [copied, setCopied] = useState('');
  const math = useFormulaMathSnapshot(formulas.length > 0);
  if (!formulas.length) return null;
  const categories = [...new Set(formulas.map(item => item.category))].sort();
  const visible = filterFormulas(formulas, search, category);
  return <section aria-labelledby="module-formulas" className="mt-10 border-t border-input pt-9">
    <LearningSectionHeading id="module-formulas">{t('labs.formulas.title', { defaultValue: 'Fórmulas úteis' })}</LearningSectionHeading>
    <p className="mt-2 text-sm text-muted-foreground">{t('labs.formulas.notice')}</p>
    <form className="mt-4 space-y-3 border border-input bg-card p-3" onSubmit={event => event.preventDefault()} onReset={event => { event.preventDefault(); setFilters({ search: '', category: '' }); }}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground" aria-live="polite">{t('labs.formulas.count', { count: visible.length, total: formulas.length })}</p>
        <button type="reset" disabled={!search && !category} className="min-h-11 text-sm font-semibold underline underline-offset-4 disabled:opacity-50">{t('labs.clearFilters')}</button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-sm font-semibold"><span>{t('labs.formulas.search')}</span><input type="search" maxLength={120} value={search} onChange={event => setFilters(current => ({ ...current, search: event.target.value }))} className="block min-h-11 w-full border border-input bg-background px-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" /></label>
        <label className="space-y-1 text-sm font-semibold"><span>{t('labs.formulas.category')}</span><NativeSelect value={category} onChange={event => setFilters(current => ({ ...current, category: event.target.value }))}><option value="">{t('labs.allAreas')}</option>{categories.map(value => <option key={value} value={value}>{value}</option>)}</NativeSelect></label>
      </div>
    </form>
    <ul className="mt-4 grid gap-3 sm:grid-cols-2">{visible.map(item => <li key={item.id} className="min-w-0 border border-input bg-card p-4">
      <p className="text-xs text-muted-foreground">{item.category}</p>
      <h3 className="mt-1 font-semibold">{item.title}</h3>
      <FormulaMath latex={item.latex} mathml={math.data?.get(item.latex)} />
      {item.notes && <p className="mt-3 text-sm text-muted-foreground">{item.notes}</p>}
      <button type="button" className="mt-3 min-h-11 text-sm font-semibold underline" onClick={async () => { try { await navigator.clipboard.writeText(item.latex); setCopied(item.id); } catch { setCopied('error'); } }}>{copied === item.id ? t('labs.formulas.copied', { defaultValue: 'Copiado' }) : t('labs.formulas.copy', { defaultValue: 'Copiar LaTeX' })}</button>
    </li>)}</ul>
    {!visible.length && <p className="mt-4 text-sm">{t('labs.formulas.noMatches')}</p>}
    {copied === 'error' && <p role="status">{t('labs.formulas.copyError', { defaultValue: 'Não foi possível copiar. Selecione a expressão manualmente.' })}</p>}
  </section>;
}
