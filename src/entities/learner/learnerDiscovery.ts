import { learnerChoices } from './learnerProfile';

type Context = typeof learnerChoices.learning_context[number];
type Goal = typeof learnerChoices.primary_goal[number];
type DiscoveryKey = 'school' | 'courses' | 'units' | 'sequences' | 'technology' | 'management' | 'education' | 'resources' | 'community' | 'labs';

const destinations = {
  school: '/courses#facodi-escola',
  courses: '/courses',
  units: '/units',
  sequences: '/sequences',
  technology: '/resources?area=technology',
  management: '/resources?area=management',
  education: '/resources?area=education',
  resources: '/resources',
  community: '/community',
  labs: '/labs',
} as const satisfies Record<DiscoveryKey, string>;

const byGoal: Record<Goal, readonly DiscoveryKey[]> = {
  academic_support: ['units', 'sequences'],
  digital_skills: ['technology', 'labs'],
  professional_development: ['management', 'technology'],
  career_transition: ['courses', 'technology'],
  lifelong_learning: ['resources', 'sequences'],
  teaching: ['education', 'resources'],
  institutional_collaboration: ['community', 'courses'],
  other: [],
};
const byContext: Record<Context, readonly DiscoveryKey[]> = {
  secondary_student: ['school', 'resources'],
  higher_education_student: ['courses', 'units'],
  educator: ['education', 'community'],
  professional: ['technology', 'resources'],
  independent_learner: ['resources', 'sequences'],
  organization_representative: ['community', 'courses'],
  other: [],
};

/** Deterministic discovery shortcuts, not a relevance score or a course recommendation.
 * Only two explicitly provided educational preferences are read. No personal identifiers,
 * impact fields, institution, activity, inference, telemetry or network access.
 * Existing catalogue routes resolve their own published content and empty states.
 */
export function learnerDiscoveryShortcuts(preferences: Readonly<{ learning_context?: string | null; primary_goal?: string | null }> | null) {
  if (!preferences) return [];
  const goal = learnerChoices.primary_goal.find(value => value === preferences.primary_goal);
  const context = learnerChoices.learning_context.find(value => value === preferences.learning_context);
  const choices = [
    ...(context === 'secondary_student' ? ['school' as const] : []),
    ...(goal ? byGoal[goal] : []),
    ...(context ? byContext[context] : []),
  ];
  return [...new Set(choices)].slice(0, 3).map(key => ({ key, href: destinations[key] }));
}
