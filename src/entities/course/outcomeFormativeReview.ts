import { readOutcomePractice } from '@/entities/course/outcomePractice';

export interface OutcomeFormativeReview {
  guidance: string;
  criteria: readonly string[];
  workedCheck: string;
}

/** Only render explicitly optional editorial self-review; preserve legacy guidance otherwise. */
export function readOutcomeFormativeReview(metadata: unknown): OutcomeFormativeReview | null {
  if (!readOutcomePractice(metadata) || !metadata || typeof metadata !== 'object' || Array.isArray(metadata)) return null;
  const data = metadata as Record<string, unknown>;
  const raw = data.facodi_formative_review_v1;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const review = raw as Record<string, unknown>;
  if (review.scope !== 'original_editorial_self_review' || review.teacher_validated !== false ||
      review.official_item_solution !== false || review.automated_grade !== false) return null;
  const guidance = typeof data.assessment_activity_guidance_original === 'string' ? data.assessment_activity_guidance_original.trim() : '';
  const workedCheck = typeof review.worked_check === 'string' ? review.worked_check.trim() : '';
  if (!guidance || !workedCheck || !Array.isArray(review.criteria) || review.criteria.length !== 3 ||
      !review.criteria.every((item): item is string => typeof item === 'string' && !!item.trim())) return null;
  const criteria = review.criteria.map(item => item.trim());
  if (new Set(criteria).size !== criteria.length) return null;
  return { guidance, criteria, workedCheck };
}
