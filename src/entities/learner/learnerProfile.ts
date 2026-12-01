import { z } from 'zod';

export const learnerChoices = {
  learning_context: ['secondary_student', 'higher_education_student', 'educator', 'professional', 'independent_learner', 'organization_representative', 'other'],
  primary_goal: ['academic_support', 'digital_skills', 'professional_development', 'career_transition', 'lifelong_learning', 'teaching', 'institutional_collaboration', 'other'],
  institution_type: ['university', 'polytechnic', 'school', 'training_center', 'company', 'nonprofit', 'public_body', 'none', 'other'],
  age_band: ['18_24', '25_44', '45_54', '55_64', '65_74', '75_plus'],
  region_group: ['faro', 'algarve_other', 'portugal_other', 'brazil', 'eu_other', 'outside_eu'],
  education_level: ['below_secondary', 'secondary', 'postsecondary', 'higher_education', 'other'],
  employment_status: ['employed', 'self_employed', 'seeking_work', 'student', 'retired', 'other_inactive'],
  digital_confidence: ['1', '2', '3', '4', '5'],
} as const;

/** Release decision: no new collection until the documented privacy and browser gates pass.
 * This is a client/application guard, not a database authorization rule.
 */
export const LEARNER_PROFILE_COLLECTION_ENABLED: boolean = false;
// Stage 2 has its own approval; enabling the learning profile must never enable impact collection.
export const LEARNER_IMPACT_COLLECTION_ENABLED: boolean = false;
export function assertLearnerProfileCollectionEnabled(): void {
  if (!LEARNER_PROFILE_COLLECTION_ENABLED) throw new Error('Learner profile collection is not enabled');
}

export const LEARNER_IMPACT_NOTICE_VERSION = 'facodi-impact-v1';
export const learnerCoreSchema = z.object({
  learning_context: z.enum(['', ...learnerChoices.learning_context]),
  primary_goal: z.enum(['', ...learnerChoices.primary_goal]),
  institution_type: z.enum(['', ...learnerChoices.institution_type]),
});
export const learnerProfileSchema = learnerCoreSchema.extend({
  impact_opt_in: z.boolean(),
  adult_attested: z.boolean(),
  age_band: z.enum(['', ...learnerChoices.age_band]),
  region_group: z.enum(['', ...learnerChoices.region_group]),
  education_level: z.enum(['', ...learnerChoices.education_level]),
  employment_status: z.enum(['', ...learnerChoices.employment_status]),
  digital_confidence: z.enum(['', ...learnerChoices.digital_confidence]),
}).refine(value => !value.impact_opt_in || value.adult_attested, {
  path: ['adult_attested'], message: 'learnerProfile.adultRequired',
});

/** Build the allowed field projection. Core-only saves must not write or clear existing impact answers.
 * The caller must enforce the release flags; this helper is not server authorization.
 */
export function buildLearnerProfilePatch(rawValues: unknown, includeImpact: boolean) {
  const core = learnerCoreSchema.parse(rawValues);
  const patch = {
    learning_context: core.learning_context || null,
    primary_goal: core.primary_goal || null,
    institution_type: core.institution_type || null,
  };
  if (!includeImpact) return patch;
  const v = learnerProfileSchema.parse(rawValues);
  return {
    ...patch,
    impact_opt_in: v.impact_opt_in,
    impact_notice_version: v.impact_opt_in ? LEARNER_IMPACT_NOTICE_VERSION : null,
    adult_attested: v.impact_opt_in && v.adult_attested,
    age_band: v.impact_opt_in ? v.age_band || null : null,
    region_group: v.impact_opt_in ? v.region_group || null : null,
    education_level: v.impact_opt_in ? v.education_level || null : null,
    employment_status: v.impact_opt_in ? v.employment_status || null : null,
    digital_confidence: v.impact_opt_in && v.digital_confidence ? Number(v.digital_confidence) : null,
  };
}

export type LearnerProfileValues = z.infer<typeof learnerProfileSchema>;
export const blankLearnerProfile: LearnerProfileValues = {
  learning_context: '', primary_goal: '', institution_type: '',
  impact_opt_in: false, adult_attested: false, age_band: '', region_group: '',
  education_level: '', employment_status: '', digital_confidence: '',
};
export const learnerProfileKeys = { mine: (userId: string) => ['facodi', 'private', userId, 'learner-profile'] as const };
