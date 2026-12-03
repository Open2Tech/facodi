/** Normalize the two published editorial metadata formats without treating
 * the learning design as an official assessment or a reviewed transcript.
 */
const record = (value: unknown): Record<string, unknown> | null =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;

const strings = (value: unknown): string[] => Array.isArray(value)
  ? [...new Set(value.filter((item): item is string => typeof item === 'string').map(item => item.trim()).filter(Boolean))]
  : [];

const text = (value: unknown): string => typeof value === 'string' ? value.trim() : '';

export function readSequenceStudyGuide(metadata: unknown) {
  const root = record(metadata);
  const legacy = record(root?.editorial_study_guide_v1);
  const design = record(root?.facodi_learning_design);
  const legacyGoals = strings(legacy?.goals);
  const designGoals = strings(design?.learning_objectives);
  return {
    goals: legacyGoals.length ? legacyGoals : designGoals.length ? designGoals : strings(design?.previous_objectives),
    topics: strings(legacy?.topics),
    activity: text(design?.suggested_activity),
    criteria: text(design?.self_assessment_criteria),
  };
}
