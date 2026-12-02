export interface UnitProgression {
  pathType: 'recommended_linear' | 'flexible_specialization';
  studyTarget: string;
  previousSlug: string | null;
  nextSlug: string | null;
}

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function nonempty(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

/** The course outline already carries the editorial target; do not infer it from titles or exam names. */
export function readEditorialStudyTarget(metadata: unknown): string | null {
  return nonempty(record(metadata)?.study_level);
}

/** Read only explicitly non-blocking editorial progression from the selected public learning object. */
export function readUnitProgression(learningObject: unknown): UnitProgression | null {
  const data = record(record(record(learningObject)?.metadata)?.progression);
  if (!data || data.prerequisite_enforced !== false || data.certification !== false) return null;
  const pathType = data.path_type;
  const studyTarget = nonempty(data.study_target);
  if ((pathType !== 'recommended_linear' && pathType !== 'flexible_specialization') || !studyTarget) return null;
  return {
    pathType,
    studyTarget,
    previousSlug: nonempty(data.recommended_previous_unit),
    nextSlug: pathType === 'recommended_linear' ? nonempty(data.suggested_next_unit) : null,
  };
}

/** Resolve against the visible course outline only; never invent a successor for a specialization. */
export function resolveUnitNeighbors<T extends { id: string; slug: string }>(outline: readonly T[], currentId: string, progression: UnitProgression | null): { previous: T | null; next: T | null } {
  const index = outline.findIndex(item => item.id === currentId);
  if (index < 0) return { previous: null, next: null };
  if (!progression) return { previous: outline[index - 1] ?? null, next: outline[index + 1] ?? null };
  const find = (slug: string | null) => outline.find(item => item.id !== currentId && item.slug === slug) ?? null;
  return { previous: find(progression.previousSlug), next: progression.pathType === 'recommended_linear' ? find(progression.nextSlug) : null };
}
