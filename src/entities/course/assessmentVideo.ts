function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function nonblank(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

/** Validate a catalogue-linked reference, without implying playback or certification review. */
export interface AssessmentVideo {
  sequenceSlug: string;
  videoObjectId: string;
  title: string;
}

export function parseAssessmentVideo(reference: unknown): AssessmentVideo | null {
  const video = record(reference);
  if (!video || video.scope !== 'existing_public_catalogue_association_and_title' ||
      !nonblank(video.sequence_slug) || !/^[a-z0-9][a-z0-9-]*$/.test(video.sequence_slug) ||
      !nonblank(video.video_object_id) || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(video.video_object_id) ||
      !nonblank(video.video_id) || !/^[A-Za-z0-9_-]{11}$/.test(video.video_id) ||
      video.source_url !== 'https://www.youtube.com/watch?v=' + video.video_id ||
      !nonblank(video.title)) return null;
  return { sequenceSlug: video.sequence_slug, videoObjectId: video.video_object_id, title: video.title.trim() };
}

