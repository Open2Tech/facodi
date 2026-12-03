import { z } from 'zod';
import { safeExternalUrl } from '@/shared/lib/navigation';

const uuid = z.string().uuid();
const fingerprint = z.string().regex(/^[0-9a-f]{64}$/);
const nonBlank = z.string().trim().min(1);
const criteria = z.array(nonBlank).length(3).refine(items => new Set(items).size === 3);
export const criterionIndex = z.union([z.literal(0), z.literal(1), z.literal(2)]);
export type CriterionIndex = z.infer<typeof criterionIndex>;

const contextSchema = z.object({
  outcome_id: uuid,
  content_fingerprint: fingerprint,
  criteria,
  guidance: nonBlank,
  worked_check: nonBlank,
  reference_title: nonBlank,
  reference_url: nonBlank,
  reference_object_id: uuid,
  reference_relation_id: uuid,
});

export interface SchoolOutcomeReviewContext {
  outcomeId: string;
  fingerprint: string;
  criteria: readonly [string, string, string];
  guidance: string;
  workedCheck: string;
  reference: { title: string; href: string; objectId: string; relationId: string };
}

/** A null context is ineligible; a malformed or mismatched response is an error, not empty progress. */
export function parseSchoolOutcomeReviewContext(raw: unknown, expectedOutcomeId: string): SchoolOutcomeReviewContext | null {
  if (raw === null) return null;
  const data = contextSchema.parse(raw);
  const href = safeExternalUrl(data.reference_url);
  if (data.outcome_id !== expectedOutcomeId || !href || !href.startsWith('https://')) {
    throw new Error('Invalid school outcome review context');
  }
  return {
    outcomeId: data.outcome_id, fingerprint: data.content_fingerprint, criteria: [data.criteria[0]!, data.criteria[1]!, data.criteria[2]!],
    guidance: data.guidance, workedCheck: data.worked_check,
    reference: { title: data.reference_title, href, objectId: data.reference_object_id, relationId: data.reference_relation_id },
  };
}

const rowsSchema = z.array(z.object({
  user_id: uuid, outcome_id: uuid, content_fingerprint: fingerprint, criterion_index: criterionIndex,
}));

/** Do not reuse checks across accounts, objectives or revisions; server readback is authoritative. */
export function readConfirmedOutcomeChecks(raw: unknown, ownerId: string, context: SchoolOutcomeReviewContext): readonly CriterionIndex[] {
  const rows = rowsSchema.parse(raw);
  if (rows.some(row => row.user_id !== ownerId || row.outcome_id !== context.outcomeId ||
    row.content_fingerprint !== context.fingerprint)) {
    throw new Error('Unexpected school outcome review rows');
  }
  const indices = rows.map(row => row.criterion_index);
  if (new Set(indices).size !== indices.length) throw new Error('Duplicate school outcome review rows');
  return indices.sort((a, b) => a - b);
}

/** All saved review requests must use the exact context rendered to the learner. */
export function outcomeCheckIdentity(context: SchoolOutcomeReviewContext, index: CriterionIndex) {
  return { outcome_id: uuid.parse(context.outcomeId), content_fingerprint: fingerprint.parse(context.fingerprint), criterion_index: criterionIndex.parse(index) };
}
