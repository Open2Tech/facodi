import { z } from 'zod';

export const curricularProgressRowSchema = z.object({
  module_id: z.string().uuid(), module_slug: z.string(), unit_slug: z.string(),
  school_year: z.number().int().nullable(),
  status: z.enum(['in_progress', 'completed']).nullable(), completed_at: z.string().nullable(),
});
export type CurricularProgressRow = z.infer<typeof curricularProgressRowSchema>;
export type CurricularProgressModule = { id: string; slug: string; title: string };

export function curricularProgressEnabled(metadata: unknown): boolean {
  return z.object({ presentation: z.object({ curricular_progress: z.literal(true) }) })
    .safeParse(metadata).success;
}

/** Never invent trackable modules or count a reused module twice. */
export function confirmedCurricularModules(unitSlug: string, modules: readonly CurricularProgressModule[], rows: readonly CurricularProgressRow[]) {
  const confirmed = new Map<string, CurricularProgressRow>();
  const ambiguous = new Set<string>();
  for (const row of rows) {
    if (row.unit_slug !== unitSlug) continue;
    const previous = confirmed.get(row.module_id);
    if (previous && (previous.status !== row.status || previous.module_slug !== row.module_slug)) ambiguous.add(row.module_id);
    confirmed.set(row.module_id, row);
  }
  const seen = new Set<string>();
  return modules.flatMap(module => {
    const row = confirmed.get(module.id);
    if (!row || row.module_slug !== module.slug || ambiguous.has(module.id) || seen.has(module.id)) return [];
    seen.add(module.id);
    return [{ ...module, completed: row.status === 'completed' }];
  });
}

export type CurricularModuleUnit = {
  slug: string | null; title: string; metadata?: unknown;
  courses: { slug: string };
};

export function curricularModuleContexts(units: readonly CurricularModuleUnit[]) {
  const unique = new Map<string, { courseSlug: string; unitSlug: string; title: string }>();
  for (const unit of units) {
    if (!unit.slug || !unit.courses.slug || !curricularProgressEnabled(unit.metadata)) continue;
    const context = { courseSlug: unit.courses.slug, unitSlug: unit.slug, title: unit.title };
    unique.set(JSON.stringify([context.courseSlug, context.unitSlug]), context);
  }
  return [...unique.values()];
}

/** A URL is a navigation hint only. Match it against actual opted-in linked units. */
export function resolveCurricularModuleContext(contexts: ReturnType<typeof curricularModuleContexts>, search: string) {
  const params = new URLSearchParams(search);
  if (params.has('course') || params.has('unit')) {
    return contexts.find(item => item.courseSlug === params.get('course') && item.unitSlug === params.get('unit'));
  }
  return contexts.length === 1 ? contexts[0] : undefined;
}

/** Unit-level counts only: the server confirms eligibility, never infer whole-course completion. */
export function summarizeCurricularUnitProgress(unitSlug: string, rows: readonly CurricularProgressRow[]) {
  const unique = new Map<string, CurricularProgressRow>();
  const ambiguous = new Set<string>();
  for (const row of rows) {
    if (row.unit_slug !== unitSlug) continue;
    const previous = unique.get(row.module_id);
    if (previous && (previous.status !== row.status || previous.module_slug !== row.module_slug)) ambiguous.add(row.module_id);
    unique.set(row.module_id, row);
  }
  const eligible = [...unique.values()].filter(row => !ambiguous.has(row.module_id));
  if (!eligible.length) return undefined;
  return { total: eligible.length, completed: eligible.filter(row => row.status === 'completed').length };
}

/** One suggestion from the selected, opted-in catalogue page; not an inferred prerequisite order.
 * A shared module has one completion state across UCs, so inconsistent identities/statuses fail closed.
 */
export function recommendCurricularModule(
  units: readonly { slug: string; title: string }[],
  rows: readonly CurricularProgressRow[],
) {
  const identities = new Map<string, CurricularProgressRow>();
  const ambiguous = new Set<string>();
  for (const row of rows) {
    const prior = identities.get(row.module_id);
    if (prior && (prior.module_slug !== row.module_slug || prior.status !== row.status)) ambiguous.add(row.module_id);
    identities.set(row.module_id, row);
  }
  const eligible = units.flatMap(unit => rows
    .filter(row => row.unit_slug === unit.slug && row.status !== 'completed' && row.module_slug.trim() && !ambiguous.has(row.module_id))
    .map(row => ({ moduleId: row.module_id, moduleSlug: row.module_slug, unitSlug: unit.slug, unitTitle: unit.title, started: row.status === 'in_progress' })));
  return eligible.find(item => item.started) ?? eligible[0];
}
