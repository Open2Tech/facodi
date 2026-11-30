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
export function assertLearnerProfileCollectionEnabled(): void {
  if (!LEARNER_PROFILE_COLLECTION_ENABLED) throw new Error('Learner profile collection is not enabled');
}

export const LEARNER_IMPACT_NOTICE_VERSION = 'facodi-impact-v1';
export const learnerProfileSchema = z.object({
  learning_context: z.enum(['', ...learnerChoices.learning_context]),
  primary_goal: z.enum(['', ...learnerChoices.primary_goal]),
  institution_type: z.enum(['', ...learnerChoices.institution_type]),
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

export type LearnerProfileValues = z.infer<typeof learnerProfileSchema>;
export const blankLearnerProfile: LearnerProfileValues = {
  learning_context: '', primary_goal: '', institution_type: '',
  impact_opt_in: false, adult_attested: false, age_band: '', region_group: '',
  education_level: '', employment_status: '', digital_confidence: '',
};
export const learnerProfileKeys = { mine: (userId: string) => ['facodi', 'private', userId, 'learner-profile'] as const };
