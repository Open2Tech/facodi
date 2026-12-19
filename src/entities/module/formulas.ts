import type { Json } from '@/integrations/supabase/types';

export type Formula = { id: string; title: string; category: string; latex: string; notes: string };

export function readFormulas(metadata: Json | null | undefined): Formula[] {
  const raw = metadata && typeof metadata === 'object' && !Array.isArray(metadata) ? metadata.formulas : null;
  const seen = new Set<string>();
  return (Array.isArray(raw) ? raw : []).flatMap(item => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return [];
    const { id, title, category, latex, notes } = item;
    if (typeof id !== 'string' || typeof title !== 'string' || typeof category !== 'string' || typeof latex !== 'string' || !id.trim() || !title.trim() || !category.trim() || !latex.trim() || seen.has(id)) return [];
    seen.add(id);
    return [{ id, title, category, latex, notes: typeof notes === 'string' ? notes : '' }];
  });
}

const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

export function filterFormulas(formulas: Formula[], search: string, category = '') {
  const terms = normalize(search).split(/\s+/).filter(Boolean);
  return formulas.filter(item => (!category || item.category === category) && terms.every(term => normalize([item.title, item.category, item.notes, item.latex].join(' ')).includes(term)));
}


/** Search across the whole library, including the reference title, without losing the source module. */
export function filterFormulaReferences<T extends { title: string; formulas: Formula[] }>(references: T[], search: string): T[] {
  const terms = normalize(search).split(/\s+/).filter(Boolean);
  return references.flatMap(reference => {
    const formulas = reference.formulas.filter(formula => {
      const text = normalize([reference.title, formula.title, formula.category, formula.notes, formula.latex].join(' '));
      return terms.every(term => text.includes(term));
    });
    return formulas.length ? [{ ...reference, formulas }] : [];
  });
}
