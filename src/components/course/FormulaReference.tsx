import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import katex from 'katex';
import { NativeSelect } from '@/components/ui/native-select';
import { filterFormulas, type Formula, type FormulaReference } from '@/entities/module/formulas';
import { moduleResourcePath } from '@/entities/module/module.api';

export function FormulaMath({ latex }: { latex: string }) {
  try {
    const markup = katex.renderToString(latex, {
      output: 'mathml', displayMode: true, trust: false, throwOnError: true, maxExpand: 100, maxSize: 10,
    });
    return <div className="min-w-0 overflow-x-auto py-3 text-lg" dangerouslySetInnerHTML={{ __html: markup }} />;
  } catch {
    return <code className="block whitespace-pre-wrap break-words py-3">{latex}</code>;
  }
}

function FormulaCards({ formulas }: { formulas: Formula[] }) {
  const categories = [...new Set(formulas.map(formula => formula.category))];
  return <div className="space-y-5">
    {categories.map(category => <section key={category} aria-label={category}>
      <h4 className="mb-2 font-semibold">{category}</h4>
      <ul className="grid gap-3 md:grid-cols-2">
        {formulas.filter(formula => formula.category === category).map(formula => <li key={formula.id} className="min-w-0 border border-input bg-card p-4">
          <h5 className="text-sm font-semibold">{formula.title}</h5>
          <FormulaMath latex={formula.latex} />
          {formula.notes && <p className="text-sm leading-relaxed text-muted-foreground">{formula.notes}</p>}
        </li>)}
      </ul>
    </section>)}
  </div>;
}

export function FormulaReferences({ references, showLinks = false }: { references: FormulaReference[]; showLinks?: boolean }) {
  const { t } = useTranslation();
  const id = useId();
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState('');
  const groups = references.filter(reference => !selected || selected === reference.id)
    .map(reference => ({ ...reference, formulas: filterFormulas(reference, query) })).filter(reference => reference.formulas.length);
  const count = groups.reduce((total, reference) => total + reference.formulas.length, 0);
  return <div className="space-y-5">
    <p className="text-sm text-muted-foreground">{t('formulaReference.notice')}</p>
    <div className="grid gap-3 sm:grid-cols-2">
      <div>
        <label htmlFor={id} className="block text-sm font-semibold">{t('formulaReference.search')}</label>
        <input id={id} type="search" maxLength={120} value={query} onChange={event => setQuery(event.target.value)} className="mt-1 min-h-11 w-full border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
      </div>
      {references.length > 1 && <div>
        <label htmlFor={id+'-subject'} className="mb-1 block text-sm font-semibold">{t('formulaReference.subject')}</label>
        <NativeSelect id={id+'-subject'} value={selected} onChange={event => setSelected(event.target.value)}>
          <option value="">{t('formulaReference.all')}</option>
          {references.map(reference => <option key={reference.id} value={reference.id}>{reference.title}</option>)}
        </NativeSelect>
      </div>}
    </div>
    <p className="text-sm text-muted-foreground" aria-live="polite">{t('formulaReference.count', { count })}</p>
    {!count && <p>{t('formulaReference.empty')}</p>}
    {groups.map(reference => <section key={reference.id} aria-label={reference.title} className="space-y-3">
      {showLinks && <h3 className="text-lg font-semibold"><Link to={moduleResourcePath('module', reference.slug)+'#module-formulas'} className="underline underline-offset-4">{reference.title}</Link></h3>}
      <FormulaCards formulas={reference.formulas} />
    </section>)}
  </div>;
}
