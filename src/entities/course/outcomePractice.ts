import { parseAssessmentVideo } from '@/entities/course/assessmentVideo';
import { moduleInUnitPath, sequenceInUnitPath } from '@/entities/course/course.paths';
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

/** Link only optional editorial practice to a sequence known to belong to the current UC. */
export function readOutcomeVideo(metadata: unknown, courseSlug: string, unitSlug: string, knownSequences: ReadonlySet<string>): { title: string; href: string } | null {
  if (!readOutcomePractice(metadata) || !metadata || typeof metadata !== 'object' || Array.isArray(metadata)) return null;
  const data = metadata as Record<string, unknown>;
  const video = parseAssessmentVideo(data.assessment_video_reference);
  if (!video || !knownSequences.has(video.sequenceSlug)) return null;
  return { title: video.title, href: sequenceInUnitPath(video.sequenceSlug, courseSlug, unitSlug, video.videoObjectId) };
}

/** A review is an optional next step, not a completion requirement or an inferred skill score. */
export function resolveUnitReviewPath(outcomes: readonly { metadata?: unknown }[], modules: readonly { slug: string }[], courseSlug: string, unitSlug: string, knownSequences: ReadonlySet<string>): string | undefined {
  const candidates = new Set<string>();
  for (const outcome of outcomes) {
    if (!readOutcomeVideo(outcome.metadata, courseSlug, unitSlug, knownSequences)) continue;
    const metadata = outcome.metadata as Record<string, unknown>;
    const slug = metadata.source_module_slug;
    if (typeof slug === 'string' && modules.some(module => module.slug === slug)) candidates.add(slug);
  }
  if (candidates.size !== 1) return undefined;
  const slug = [...candidates][0];
  return moduleInUnitPath(slug, courseSlug, unitSlug) + '#module-practice';
}
