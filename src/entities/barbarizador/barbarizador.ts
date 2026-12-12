import { z } from 'zod';
import { postgresUuidSchema } from '@/shared/api/supabase/postgresUuid';

export const MAX_SEQUENCES = 12;
const dateOnly = z.iso.date();
export const barbarizadorInput = z.object({
  goal: z.string().trim().min(3).max(160),
  unit_id: postgresUuidSchema,
  start_date: dateOnly,
  target_date: dateOnly,
  sequence_ids: z.array(postgresUuidSchema).max(MAX_SEQUENCES),
}).refine(value => value.target_date >= value.start_date && new Set(value.sequence_ids).size === value.sequence_ids.length);
export type BarbarizadorInput = z.infer<typeof barbarizadorInput>;

export function localDate(date = new Date()) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

export type RoadmapStep = { key: string; kind: 'diagnose' | 'sequence' | 'practice' | 'review'; date: string };
/** Stable calendar arithmetic in UTC, independent of DST or the learner's timezone. */
export function buildRoadmap(start: string, target: string, sequenceIds: readonly string[]): RoadmapStep[] {
  const keys = [...new Set(sequenceIds)].slice(0, MAX_SEQUENCES);
  const steps: { key: string; kind: RoadmapStep['kind'] }[] = [
    { key: 'diagnose', kind: 'diagnose' },
    ...keys.map(key => ({ key, kind: 'sequence' as const })),
    { key: 'practice', kind: 'practice' }, { key: 'review', kind: 'review' },
  ];
  const first = Date.parse(start + 'T00:00:00Z');
  const days = Math.max(0, (Date.parse(target + 'T00:00:00Z') - first) / 86_400_000);
  return steps.map((step, index) => ({
    ...step,
    date: new Date(first + Math.round(days * index / (steps.length - 1)) * 86_400_000).toISOString().slice(0, 10),
  }));
}

export function completionCount(steps: readonly RoadmapStep[], completed: readonly string[]) {
  const done = new Set(completed);
  return steps.filter(step => done.has(step.key)).length;
}
