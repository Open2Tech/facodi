export type Formula = { id: string; title: string; category: string; latex: string; notes?: string };
export type FormulaReference = { id: string; slug: string; title: string; formulas: Formula[] };
const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value && typeof value === 'object' && !Array.isArray(value));
const field = (value: unknown, max: number) => typeof value === 'string' && value.trim() && value.length <= max ? value.trim() : null;

export function readFormulas(metadata: unknown): Formula[] {
  if (!isRecord(metadata) || metadata.resource_kind !== 'formula_reference' || !Array.isArray(metadata.formulas)) return [];
  const seen = new Set<string>();
  return metadata.formulas.flatMap(value => {
    if (!isRecord(value)) return [];
    const id = field(value.id, 100), title = field(value.title, 250), category = field(value.category, 200), latex = field(value.latex, 2000);
    if (!id || !title || !category || !latex || seen.has(id)) return [];
    seen.add(id);
    return [{ id, title, category, latex, notes: field(value.notes, 2000) ?? undefined }];
  });
}

const normalize = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
export function filterFormulas(reference: FormulaReference, query: string): Formula[] {
  const tokens = normalize(query.trim()).split(/\s+/).filter(Boolean);
  return reference.formulas.filter(formula => {
    const haystack = normalize([reference.title, formula.title, formula.category, formula.latex, formula.notes].join(' '));
    return tokens.every(token => haystack.includes(token));
  });
}
