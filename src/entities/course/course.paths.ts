export const unitPath = (courseSlug: string, unitSlug: string) =>
  `/courses/${encodeURIComponent(courseSlug)}/units/${encodeURIComponent(unitSlug)}`;

/** Stable entrypoint for course resources, with optional UC and shareable search. */
export const courseMaterialsPath = (courseSlug: string, unitSlug?: string | null, search?: string | null) => {
  const path = `/courses/${encodeURIComponent(courseSlug)}`;
  const params = [
    unitSlug ? `materialsUnit=${encodeURIComponent(unitSlug)}` : null,
    search?.trim() ? `materialsSearch=${encodeURIComponent(search.trim())}` : null,
  ].filter(Boolean);
  return `${path}${params.length ? `?${params.join('&')}` : ''}#course-materials`;
};

/** Keep the selected course and UC through reloads, sign-in and lesson changes. */
export function sequenceInUnitPath(sequenceSlug: string, courseSlug: string, unitSlug: string, videoId?: string) {
  const params = new URLSearchParams({ course: courseSlug, unit: unitSlug });
  if (videoId) params.set('v', videoId);
  return '/sequences/' + encodeURIComponent(sequenceSlug) + '?' + params.toString();
}

/** Keep the curricular context when reading a module, without changing its canonical URL. */
export function moduleInUnitPath(moduleSlug: string, courseSlug?: string, unitSlug?: string) {
  const path = '/modules/' + encodeURIComponent(moduleSlug);
  return courseSlug && unitSlug ? path + '?' + new URLSearchParams({ course: courseSlug, unit: unitSlug }).toString() : path;
}

/** A published resource may explicitly point to its native mixed-media study module.
 * Accept a catalogue slug only, never an arbitrary redirect URL. Target visibility
 * is still checked by the normal public module lookup and RLS.
 */
export function nativeStudyModulePath(metadata: unknown): string | null {
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) return null;
  const slug = (metadata as Record<string, unknown>).native_study_module_slug;
  return typeof slug === 'string' && /^[a-z0-9][a-z0-9-]{2,180}$/.test(slug)
    ? moduleInUnitPath(slug) : null;
}
