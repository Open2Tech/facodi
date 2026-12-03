import { describe, expect, it } from 'vitest';
import { buildLearnerProfilePatch, LEARNER_IMPACT_COLLECTION_ENABLED, assertLearnerProfileCollectionEnabled, LEARNER_PROFILE_COLLECTION_ENABLED, blankLearnerProfile, learnerProfileKeys, learnerProfileSchema } from './learnerProfile';

import * as release from './learnerProfileRelease';

describe('private learner profile', () => {
  it('uses the same closed release gates in the shell and profile domain', () => {
    expect(release.LEARNER_PROFILE_COLLECTION_ENABLED).toBe(LEARNER_PROFILE_COLLECTION_ENABLED);
    expect(release.LEARNER_IMPACT_COLLECTION_ENABLED).toBe(LEARNER_IMPACT_COLLECTION_ENABLED);
    expect(release.assertLearnerProfileCollectionEnabled).toBe(assertLearnerProfileCollectionEnabled);
    expect(release.LEARNER_PROFILE_COLLECTION_ENABLED).toBe(false);
    expect(release.LEARNER_IMPACT_COLLECTION_ENABLED).toBe(false);
  });
  it('keeps new collection disabled until the documented release gates pass', () => {
    expect(LEARNER_PROFILE_COLLECTION_ENABLED).toBe(false);
    expect(LEARNER_IMPACT_COLLECTION_ENABLED).toBe(false);
    expect(() => assertLearnerProfileCollectionEnabled()).toThrow('Learner profile collection is not enabled');
  });
  it('projects only three core fields when impact collection is paused, even with impact input', () => {
    const patch = buildLearnerProfilePatch({ ...blankLearnerProfile, learning_context: 'professional', impact_opt_in: true, adult_attested: true, age_band: '55_64' }, false);
    expect(patch).toEqual({ learning_context: 'professional', primary_goal: null, institution_type: null });
    expect(patch).not.toHaveProperty('impact_opt_in');
    expect(patch).not.toHaveProperty('age_band');
  });
  it('validates core answers independently of inactive impact input', () => {
    expect(buildLearnerProfilePatch({ ...blankLearnerProfile, impact_opt_in: true, adult_attested: false }, false)).toEqual({ learning_context: null, primary_goal: null, institution_type: null });
    expect(() => buildLearnerProfilePatch({ ...blankLearnerProfile, primary_goal: 'invalid' }, false)).toThrow();
  });
  it('requires valid separate adult participation when impact is explicitly enabled', () => {
    expect(() => buildLearnerProfilePatch({ ...blankLearnerProfile, impact_opt_in: true }, true)).toThrow();
    expect(buildLearnerProfilePatch({ ...blankLearnerProfile, impact_opt_in: true, adult_attested: true, digital_confidence: '3' }, true)).toMatchObject({ impact_opt_in: true, adult_attested: true, impact_notice_version: 'facodi-impact-v1', digital_confidence: 3 });
  });
  it('clears impact fields only when an enabled impact form saves an explicit opt-out', () => {
    expect(buildLearnerProfilePatch({ ...blankLearnerProfile, age_band: '55_64' }, true)).toMatchObject({ impact_opt_in: false, age_band: null, impact_notice_version: null });
  });
  it('allows skipping every question without impact consent', () => {
    expect(learnerProfileSchema.safeParse(blankLearnerProfile).success).toBe(true);
  });
  it('requires an adult attestation only for the optional impact questionnaire', () => {
    expect(learnerProfileSchema.safeParse({ ...blankLearnerProfile, impact_opt_in: true }).success).toBe(false);
    expect(learnerProfileSchema.safeParse({ ...blankLearnerProfile, impact_opt_in: true, adult_attested: true, age_band: '55_64' }).success).toBe(true);
  });
  it('rejects unknown categories and out-of-range confidence values', () => {
    expect(learnerProfileSchema.safeParse({ ...blankLearnerProfile, learning_context: 'admin' }).success).toBe(false);
    expect(learnerProfileSchema.safeParse({ ...blankLearnerProfile, digital_confidence: '6' }).success).toBe(false);
  });
  it('isolates cached answers by account', () => {
    expect(learnerProfileKeys.mine('a')).not.toEqual(learnerProfileKeys.mine('b'));
    expect(learnerProfileKeys.mine('a').slice(0, 3)).toEqual(['facodi', 'private', 'a']);
  });
});
