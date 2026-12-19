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
