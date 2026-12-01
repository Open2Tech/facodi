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
