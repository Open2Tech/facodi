import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { PageState } from '@/components/layout/PageState';
import { StaticPageSeo } from '@/components/layout/StaticPageSeo';
import { NativeSelect } from '@/components/ui/native-select';
import { FormulaReference } from '@/components/course/FormulaReference';
import { filterFormulaReferences, readFormulas } from '@/entities/module/formulas';
import { useFormulaReferences } from '@/features/modules/useModules';

export default function LabFormulas() {
  const { t } = useTranslation();
  const query = useFormulaReferences();
  const [params, setParams] = useSearchParams();
  const selected = params.get('reference');
  const [search, setSearch] = useState('');
  const title = t('labs.formulas.title', { defaultValue: 'Fórmulas úteis' });
  const description = t('labs.formulas.description', { defaultValue: 'Consulte formulários por disciplina e encontre expressões para resolver exercícios.' });
  const references = (query.data ?? []).map(item => ({ ...item, formulas: readFormulas(item.metadata) })).filter(item => item.formulas.length > 0);
  const matching = filterFormulaReferences(references, search);
  const current = matching.find(item => item.slug === selected) ?? matching[0];
  const count = matching.reduce((total, item) => total + item.formulas.length, 0);
  return <article>
    <StaticPageSeo path="/labs/formulas" />
    <header className="border-t-4 border-t-brand-cyan pt-6">
      <Link to="/labs" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold underline underline-offset-4"><ArrowLeft className="h-4 w-4" aria-hidden="true" />{t('labs.title')}</Link>
      <h1 className="mt-4 text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">{title}</h1>
      <p className="mt-3 max-w-prose text-lg text-muted-foreground">{description}</p>
    </header>
    {query.isSuccess && references.length > 0 && <div className="mt-8 max-w-xl space-y-2 border border-input bg-card p-4">
      <label htmlFor="formula-library-search" className="block text-sm font-semibold">{t('labs.formulas.searchAll')}</label>
      <input id="formula-library-search" type="search" maxLength={120} value={search} onChange={event => setSearch(event.target.value)} className="min-h-11 w-full border border-input bg-background px-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
      <p className="text-sm text-muted-foreground" aria-live="polite">{t('labs.formulas.libraryCount', { count, references: matching.length })}</p>
    </div>}
    {query.isPending ? <PageState loading /> : query.isError ? <PageState title={t('common.error')} description={query.error.message} retry={() => void query.refetch()} /> : !current ? <PageState title={t('labs.noMatches')} /> : <>
      <div className="mt-8 max-w-xl space-y-2 border border-input bg-card p-4">
        <label htmlFor="formula-reference" className="block text-sm font-semibold">{t('labs.formulas.reference', { defaultValue: 'Formulário' })}</label>
        <NativeSelect id="formula-reference" value={current.slug} onChange={event => setParams({ reference: event.target.value })}>{matching.map(item => <option value={item.slug} key={item.id}>{item.title} ({item.formulas.length})</option>)}</NativeSelect>
        <Link to={'/modules/' + encodeURIComponent(current.slug)} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold underline underline-offset-4">{t('labs.formulas.openModule', { defaultValue: 'Abrir módulo e contexto curricular' })}<ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
      </div>
      <FormulaReference key={current.id} formulas={current.formulas} />
    </>}
  </article>;
}
