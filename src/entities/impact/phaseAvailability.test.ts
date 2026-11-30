import { describe, expect, it } from 'vitest';
import { phaseAvailability, validAssessmentWindows, type AssessmentAccess, type AssessmentWindows } from './phaseAvailability';

const windows: AssessmentWindows = {
  entry: { opensAt: 100, closesAt: 200 },
  exit: { opensAt: 300, closesAt: 400 },
  followup_6m: { opensAt: 500, closesAt: 600 },
};
const access: AssessmentAccess = {
  cohortStatus: 'active', windows, admitted: true,
  noticeVersion: 'pilot-v1', requiredNoticeVersion: 'pilot-v1',
  consentedAt: 90, followupConsentedAt: null, submittedPhases: [],
};

describe('assessment phase availability (projection, not authorization)', () => {
  it('uses exact half-open UTC boundaries and allows gaps', () => {
    expect(validAssessmentWindows(windows)).toBe(true);
    expect(phaseAvailability(access, 'entry', 99)).toBe('not_open');
    expect(phaseAvailability(access, 'entry', 100)).toBe('available');
    expect(phaseAvailability(access, 'entry', 199)).toBe('available');
    expect(phaseAvailability(access, 'entry', 200)).toBe('closed');
    expect(phaseAvailability(access, 'exit', 250)).toBe('not_open');
    expect(phaseAvailability(access, 'exit', 300)).toBe('available');
  });
  it('rejects inactive cohorts and missing or overlapping schedules', () => {
    expect(phaseAvailability({ ...access, cohortStatus: 'draft' }, 'entry', 150)).toBe('inactive_cohort');
    expect(phaseAvailability({ ...access, cohortStatus: 'closed' }, 'entry', 150)).toBe('inactive_cohort');
    expect(phaseAvailability({ ...access, windows: null }, 'entry', 150)).toBe('invalid_schedule');
    expect(validAssessmentWindows({ ...windows, exit: { opensAt: 199, closesAt: 400 } })).toBe(false);
    expect(validAssessmentWindows({ ...windows, entry: { opensAt: 100, closesAt: 100 } })).toBe(false);
    expect(validAssessmentWindows({ ...windows, entry: { opensAt: NaN, closesAt: 200 } })).toBe(false);
    expect(phaseAvailability(access, 'entry', Infinity)).toBe('invalid_schedule');
  });
  it('requires explicit admission and the current affirmative choice', () => {
    expect(phaseAvailability({ ...access, admitted: false }, 'entry', 150)).toBe('not_admitted');
    expect(phaseAvailability({ ...access, consentedAt: null }, 'entry', 150)).toBe('consent_required');
    expect(phaseAvailability({ ...access, noticeVersion: 'old' }, 'entry', 150)).toBe('consent_required');
    expect(phaseAvailability({ ...access, consentedAt: 151 }, 'entry', 150)).toBe('consent_required');
  });
  it('requires separate valid follow-up permission and prevents repeated submissions', () => {
    expect(phaseAvailability(access, 'followup_6m', 550)).toBe('followup_consent_required');
    expect(phaseAvailability({ ...access, followupConsentedAt: 89 }, 'followup_6m', 550)).toBe('followup_consent_required');
    expect(phaseAvailability({ ...access, followupConsentedAt: 551 }, 'followup_6m', 550)).toBe('followup_consent_required');
    expect(phaseAvailability({ ...access, followupConsentedAt: 400 }, 'followup_6m', 550)).toBe('available');
    expect(phaseAvailability({ ...access, submittedPhases: ['entry'] }, 'entry', 150)).toBe('already_submitted');
    expect(phaseAvailability({ ...access, submittedPhases: ['entry'] }, 'exit', 350)).toBe('available');
  });
});
