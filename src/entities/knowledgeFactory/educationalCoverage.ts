import { z } from 'zod';

const count = z.number().int().nonnegative();
const course = z.object({ course_slug: z.string(), course_title: z.string(), institution: z.string(), degree_type: z.string() });
const unit = course.extend({
  unit_id: z.string(), unit_slug: z.string().nullable(), unit_title: z.string(), unit_code: z.string(), language: z.string(),
  materials: count, av: count, editorial: count, structured: count, outcomes: count,
  modality_specific: z.boolean(), measured: z.boolean(),
  video_count: count.nullish(), playlist_count: count.nullish(), module_count: count.nullish(), document_count: count.nullish(), external_resource_count: count.nullish(),
});
export const coverageSchema = z.object({
  contract: z.literal('kf_educational_coverage.v1'), generated_at: z.string(),
  courses: z.array(course), units: z.array(unit),
  inventory: z.array(z.object({ object_type: z.string(), total: count, published: count, draft: count, no_public_parent: count })),
});
export type CoverageUnit = z.infer<typeof unit>;
export type CoverageSnapshot = z.infer<typeof coverageSchema>;
export const materialTypes = ['video', 'playlist', 'module', 'document', 'external_resource'] as const;
export type MaterialType = typeof materialTypes[number];
export function materialCount(row: CoverageUnit, type: MaterialType) {
  return row.measured ? row[`${type}_count`] ?? null : null;
}
export function summarizeMaterialType(rows: readonly CoverageUnit[], type: MaterialType) {
  let measured = 0, covered = 0, associations = 0;
  for (const row of rows) {
    const n = materialCount(row, type);
    if (n === null) continue;
    measured++;
    if (n > 0) covered++;
    associations += n;
  }
  return { measured, covered, missing: measured - covered, unknown: rows.length - measured, associations };
}
export const gapFilters = ['all', 'empty', 'av', 'editorial', 'structured', 'outcomes', 'modality', 'unmeasured', ...materialTypes] as const;
export type GapFilter = typeof gapFilters[number];

export function matchesGap(row: CoverageUnit, filter: GapFilter) {
  if (filter === 'all') return true;
  if (filter === 'unmeasured') return !row.measured;
  if (filter === 'outcomes') return row.outcomes === 0;
  if (filter === 'modality') return row.modality_specific;
  if (!row.measured) return false;
  switch (filter) {
    case 'empty': return row.materials === 0;
    case 'av': case 'editorial': case 'structured': return row[filter] === 0;
    default: return materialCount(row, filter) === 0;
  }
}
export function summarizeCoverage(rows: readonly CoverageUnit[]) {
  const measured = rows.filter(row => row.measured);
  const covered = measured.filter(row => row.materials > 0).length;
  return {
    total: rows.length, measured: measured.length, covered,
    empty: measured.length - covered, unmeasured: rows.length - measured.length,
    av: measured.filter(row => row.av > 0).length,
    editorial: measured.filter(row => row.editorial > 0).length,
    structured: measured.filter(row => row.structured > 0).length,
    outcomes: rows.filter(row => row.outcomes > 0).length,
    modality: rows.filter(row => row.modality_specific).length,
  };
}
export function priority(row: CoverageUnit) {
  if (!row.measured) return 0;
  if (row.materials === 0 && !row.modality_specific) return 1;
  if (row.modality_specific && row.structured === 0) return 2;
  if (row.materials === 0 || (!row.modality_specific && (row.av === 0 || row.editorial === 0)) || row.structured === 0) return 3;
  if (row.outcomes === 0) return 4;
  return 5;
}
