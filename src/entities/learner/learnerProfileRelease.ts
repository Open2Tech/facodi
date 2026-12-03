// Lightweight release gates: importing these must not initialize profile schemas or queries.
/** Release decision: no new collection until the documented privacy and browser gates pass.
 * This is a client/application guard, not a database authorization rule.
 */
export const LEARNER_PROFILE_COLLECTION_ENABLED: boolean = false;
// Stage 2 has its own approval; enabling the learning profile must never enable impact collection.
export const LEARNER_IMPACT_COLLECTION_ENABLED: boolean = false;
export function assertLearnerProfileCollectionEnabled(): void {
  if (!LEARNER_PROFILE_COLLECTION_ENABLED) throw new Error('Learner profile collection is not enabled');
}
