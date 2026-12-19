import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getFormulaMathSnapshot } from '@/entities/module/formulaMathSnapshot';
import { FormulaMath } from './FormulaMath';
import { useTranslation } from 'react-i18next';
import { NativeSelect } from '@/components/ui/native-select';
import { LearningSectionHeading } from '@/components/layout/LearningDetailHeader';
import { filterFormulas, type Formula } from '@/entities/module/formulas';

export function FormulaReference({ formulas }: { formulas: Formula[] }) {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [copied, setCopied] = useState('');
  const math = useQuery({
    queryKey: ['facodi', 'labs', 'formula-mathml', 1],
    queryFn: ({ signal }) => getFormulaMathSnapshot(signal),
    enabled: formulas.length > 0,
    staleTime: 10 * 60_000,
    retry: false,
  });
  if (!formulas.length) return null;
  const categories = [...new Set(formulas.map(item => item.category))].sort();
  const visible = filterFormulas(formulas, search, category);
  return <section aria-labelledby="module-formulas" className="mt-10 border-t border-input pt-9">
    <LearningSectionHeading id="module-formulas">{t('labs.formulas.title', { defaultValue: 'Fórmulas úteis' })}</LearningSectionHeading>
    <p className="mt-2 text-sm text-muted-foreground">{t('labs.formulas.notice')}</p>
    <div className="mt-4 grid gap-3 sm:grid-cols-2">
      <label className="space-y-1 text-sm font-semibold"><span>{t('labs.formulas.search', { defaultValue: 'Pesquisar fórmulas' })}</span><input type="search" maxLength={120} value={search} onChange={event => setSearch(event.target.value)} className="block min-h-11 w-full border border-input bg-background px-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" /></label>
      <label className="space-y-1 text-sm font-semibold"><span>{t('labs.formulas.category', { defaultValue: 'Categoria' })}</span><NativeSelect value={category} onChange={event => setCategory(event.target.value)}><option value="">{t('labs.allAreas')}</option>{categories.map(value => <option key={value} value={value}>{value}</option>)}</NativeSelect></label>
    </div>
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
      <p className="text-sm text-muted-foreground" aria-live="polite">{t('labs.formulas.count', { count: visible.length, total: formulas.length, defaultValue: '{{count}} / {{total}} fórmulas' })}</p>
      {(search || category) && <button type="button" className="min-h-11 text-sm font-semibold underline" onClick={() => { setSearch(''); setCategory(''); }}>{t('labs.clearFilters')}</button>}
    </div>
    <ul className="mt-4 grid gap-3 sm:grid-cols-2">{visible.map(item => <li key={item.id} className="min-w-0 border border-input bg-card p-4">
      <p className="text-xs text-muted-foreground">{item.category}</p>
      <h3 className="mt-1 font-semibold">{item.title}</h3>
      <FormulaMath latex={item.latex} mathml={math.data?.get(item.latex)} />
      {item.notes && <p className="mt-3 text-sm text-muted-foreground">{item.notes}</p>}
      <button type="button" className="mt-3 min-h-11 text-sm font-semibold underline" onClick={async () => { try { await navigator.clipboard.writeText(item.latex); setCopied(item.id); } catch { setCopied('error'); } }}>{copied === item.id ? t('labs.formulas.copied', { defaultValue: 'Copiado' }) : t('labs.formulas.copy', { defaultValue: 'Copiar LaTeX' })}</button>
    </li>)}</ul>
    {!visible.length && <p className="mt-4 text-sm">{t('labs.noMatches')}</p>}
    {copied === 'error' && <p role="status">{t('labs.formulas.copyError', { defaultValue: 'Não foi possível copiar. Selecione a expressão manualmente.' })}</p>}
  </section>;
}
