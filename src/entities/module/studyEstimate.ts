export type StudyDifficulty = 'beginner' | 'intermediate' | 'advanced';
export type StudyEstimate = { minutes?: number; difficulty?: StudyDifficulty };

const record = (value: unknown): value is Record<string, unknown> =>
  Boolean(value && typeof value === 'object' && !Array.isArray(value));

/** Suggested editorial study sessions, never official exam durations or measured learner times. */
export function parseStudyEstimate(metadata: unknown): StudyEstimate | null {
  if (!record(metadata) || !record(metadata.source_first_assessment)) return null;
  const raw = metadata.source_first_assessment.study_estimate;
  if (!record(raw) || raw.not_official !== true) return null;
  const estimate: StudyEstimate = {};
  if (typeof raw.minutes === 'number' && Number.isInteger(raw.minutes) && raw.minutes > 0 && raw.minutes <= 1440) {
    estimate.minutes = raw.minutes;
  }
  if (raw.difficulty === 'beginner' || raw.difficulty === 'intermediate' || raw.difficulty === 'advanced') {
    estimate.difficulty = raw.difficulty;
  }
  return estimate.minutes !== undefined || estimate.difficulty !== undefined ? estimate : null;
}
