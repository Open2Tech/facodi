import { describe, expect, it } from 'vitest';
import { assertLearnerProfileCollectionEnabled, LEARNER_PROFILE_COLLECTION_ENABLED, blankLearnerProfile, learnerProfileKeys, learnerProfileSchema } from './learnerProfile';

describe('private learner profile', () => {
  it('keeps new collection disabled until the documented release gates pass', () => {
    expect(LEARNER_PROFILE_COLLECTION_ENABLED).toBe(false);
    expect(() => assertLearnerProfileCollectionEnabled()).toThrow('Learner profile collection is not enabled');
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
