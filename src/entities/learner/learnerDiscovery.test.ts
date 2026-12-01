import { describe, expect, it } from 'vitest';
import { learnerDiscoveryShortcuts } from './learnerDiscovery';

describe('learner discovery shortcuts', () => {
  it('does not infer preferences from empty or unrecognized values', () => {
    expect(learnerDiscoveryShortcuts(null)).toEqual([]);
    expect(learnerDiscoveryShortcuts({ learning_context: 'other', primary_goal: 'other' })).toEqual([]);
    expect(learnerDiscoveryShortcuts({ learning_context: '__proto__', primary_goal: 'constructor' })).toEqual([]);
  });
  it('reuses the existing school section for secondary students without selecting a country', () => {
    const links = learnerDiscoveryShortcuts({ learning_context: 'secondary_student', primary_goal: 'academic_support' });
    expect(links).toEqual([{ key: 'school', href: '/courses#facodi-escola' }, { key: 'units', href: '/units' }, { key: 'sequences', href: '/sequences' }]);
  });
  it('deduplicates bounded routes using declared preferences', () => {
    const links = learnerDiscoveryShortcuts({ learning_context: 'professional', primary_goal: 'digital_skills' });
    expect(links.map(link => link.key)).toEqual(['technology', 'labs', 'resources']);
    expect(links[0].href).toBe('/resources?area=technology');
  });
  it('does not read impact or institution data', () => {
    const basic = { learning_context: 'educator', primary_goal: 'teaching' };
    const expanded = { ...basic, age_band: '55_64', region_group: 'faro', employment_status: 'seeking_work', institution_type: 'company', impact_opt_in: true };
    expect(learnerDiscoveryShortcuts(expanded)).toEqual(learnerDiscoveryShortcuts(basic));
    expect(learnerDiscoveryShortcuts(basic).map(link => link.key)).toEqual(['education', 'resources', 'community']);
  });
  it('allows institution representatives to find community collaboration without claiming eligibility', () => {
    expect(learnerDiscoveryShortcuts({ primary_goal: 'institutional_collaboration' }).map(link => link.href)).toEqual(['/community', '/courses']);
  });
});
