import { sequenceInUnitPath } from '@/entities/course/course.paths';

export interface GuidedAssessment {
  attempt: string;
  review: string;
  referenceSlugs: string[];
}

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function nonblank(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

/** External or self-review only; do not interpret this metadata as a score or certification. */
export function readGuidedAssessment(metadata: unknown): GuidedAssessment | null {
  const data = record(record(metadata)?.self_assessment);
  if (!data || data.score_sync !== false || data.certification !== false ||
      data.scoring !== 'external_or_self_review_only' ||
      !nonblank(data.attempt_guidance) || !nonblank(data.review_guidance) ||
      !Array.isArray(data.reference_slugs) || !data.reference_slugs.every(nonblank)) return null;
  return { attempt: data.attempt_guidance.trim(), review: data.review_guidance.trim(), referenceSlugs: [...new Set(data.reference_slugs)] };
}

/** Remove only the exact duplicated suffix from the historical description, preserving all other prose. */
export function studyDescription(description: string | null, assessment: GuidedAssessment | null): string | null {
  if (!description || !assessment) return description;
  const suffix = '\n\nAutoavaliação orientada (FACODI): ' + assessment.attempt + ' ' + assessment.review;
  return description.endsWith(suffix) ? description.slice(0, -suffix.length) : description;
}

/** Use only resources already returned by the module's public content query. */
export function resolveAssessmentReferences<T extends { slug: string; object_type: string }>(assessment: GuidedAssessment, items: readonly T[]): T[] {
  return assessment.referenceSlugs.flatMap(slug => {
    const item = items.find(item => item.slug === slug && item.object_type === 'external_resource');
    return item ? [item] : [];
  });
}

export interface AssessmentVideo {
  sequenceSlug: string;
  videoObjectId: string;
  title: string;
}

export function readAssessmentVideo(metadata: unknown): AssessmentVideo | null {
  if (!readGuidedAssessment(metadata)) return null;
  const video = record(record(record(metadata)?.self_assessment)?.video_reference);
  if (!video || video.scope !== 'existing_public_catalogue_association_and_title' ||
      !nonblank(video.sequence_slug) || !/^[a-z0-9][a-z0-9-]*$/.test(video.sequence_slug) ||
      !nonblank(video.video_object_id) || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(video.video_object_id) ||
      !nonblank(video.video_id) || !/^[A-Za-z0-9_-]{11}$/.test(video.video_id) ||
      video.source_url !== 'https://www.youtube.com/watch?v=' + video.video_id ||
      !nonblank(video.title)) return null;
  return { sequenceSlug: video.sequence_slug, videoObjectId: video.video_object_id, title: video.title.trim() };
}

/** Select the learning-object UUID, not the YouTube ID. Preserve only a known curricular context. */
export function assessmentVideoPath(video: AssessmentVideo, units: readonly { slug: string; courses: { slug: string } }[], search: string): string {
  const params = new URLSearchParams(search);
  const selected = units.find(unit => unit.courses.slug === params.get('course') && unit.slug === params.get('unit'));
  const context = selected ?? (units.length === 1 ? units[0] : undefined);
  return context
    ? sequenceInUnitPath(video.sequenceSlug, context.courses.slug, context.slug, video.videoObjectId)
    : '/sequences/' + encodeURIComponent(video.sequenceSlug) + '?v=' + encodeURIComponent(video.videoObjectId);
}
