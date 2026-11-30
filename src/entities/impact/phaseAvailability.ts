import type { AssessmentPhase } from './assessment';

/** UTC epoch milliseconds, half-open intervals [opensAt, closesAt).
 * This is a pure availability projection, NOT a database authorization policy.
 * Future submission must recheck the same conditions atomically on the server.
 */
export type AssessmentWindow = Readonly<{ opensAt: number; closesAt: number }>;
export type AssessmentWindows = Readonly<Record<AssessmentPhase, AssessmentWindow>>;
export type AssessmentAccess = Readonly<{
  cohortStatus: 'draft' | 'active' | 'closed';
  windows: AssessmentWindows | null;
  admitted: boolean;
  noticeVersion: string | null;
  requiredNoticeVersion: string;
  consentedAt: number | null;
  followupConsentedAt: number | null;
  submittedPhases: readonly AssessmentPhase[];
}>;
export type PhaseAvailability = 'available' | 'invalid_schedule' | 'inactive_cohort' |
  'not_admitted' | 'consent_required' | 'followup_consent_required' |
  'already_submitted' | 'not_open' | 'closed';

const phases = ['entry', 'exit', 'followup_6m'] as const;
function validTime(value: number): boolean {
  return Number.isSafeInteger(value) && Math.abs(value) <= 8_640_000_000_000_000;
}
export function validAssessmentWindows(windows: AssessmentWindows): boolean {
  return phases.every((phase, index) => {
    const w = windows[phase];
    if (!w || !validTime(w.opensAt) || !validTime(w.closesAt) || w.opensAt >= w.closesAt) return false;
    return index === 0 || windows[phases[index - 1]].closesAt <= w.opensAt;
  });
}
export function phaseAvailability(access: AssessmentAccess, phase: AssessmentPhase, now: number): PhaseAvailability {
  if (!validTime(now) || !phases.includes(phase)) return 'invalid_schedule';
  if (access.cohortStatus !== 'active') return 'inactive_cohort';
  if (!access.windows || !validAssessmentWindows(access.windows)) return 'invalid_schedule';
  if (!access.admitted) return 'not_admitted';
  if (!access.requiredNoticeVersion.trim() || access.noticeVersion !== access.requiredNoticeVersion ||
      access.consentedAt === null || !validTime(access.consentedAt) || access.consentedAt > now) return 'consent_required';
  if (phase === 'followup_6m' && (access.followupConsentedAt === null ||
      !validTime(access.followupConsentedAt) || access.followupConsentedAt < access.consentedAt ||
      access.followupConsentedAt > now)) return 'followup_consent_required';
  if (access.submittedPhases.includes(phase)) return 'already_submitted';
  const window = access.windows[phase];
  if (now < window.opensAt) return 'not_open';
  if (now >= window.closesAt) return 'closed';
  return 'available';
}
