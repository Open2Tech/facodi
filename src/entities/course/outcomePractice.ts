import { safeExternalUrl } from '@/shared/lib/navigation';

export interface OutcomePractice {
  title: string;
  href: string;
  guidance: string | null;
}

/** Optional editorial links only; legacy and malformed metadata must not break the unit. */
export function readOutcomePractice(metadata: unknown): OutcomePractice | null {
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) return null;
  const data = metadata as Record<string, unknown>;
  if (data.assessment_is_optional !== true || data.official_learning_outcome !== false) return null;
  const title = typeof data.assessment_reference_title === 'string' ? data.assessment_reference_title.trim() : '';
  const href = typeof data.assessment_reference_url === 'string' ? safeExternalUrl(data.assessment_reference_url.trim()) : undefined;
  const guidance = typeof data.assessment_activity_guidance === 'string' ? data.assessment_activity_guidance.trim() || null : null;
  return title && href ? { title, href, guidance } : null;
}
