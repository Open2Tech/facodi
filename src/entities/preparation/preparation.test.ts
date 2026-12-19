import { describe, expect, it } from 'vitest';
import { preparationGoalInputSchema } from './preparation';

describe('preparationGoalInputSchema', () => {
  it('accepts a concrete ENEM goal', () => {
    expect(preparationGoalInputSchema.parse({
      goalType: 'enem',
      targetSlug: 'ensino-medio-brasil',
      targetLabel: 'ENEM',
      targetDate: '2027-11-14',
      weeklyMinutes: 300,
      knowledgeLevel: 'developing',
      priorityAreas: ['math', 'naturalSciences'],
    })).toMatchObject({ targetLabel: 'ENEM', weeklyMinutes: 300 });
  });

  it('rejects invalid availability and blank labels', () => {
    expect(preparationGoalInputSchema.safeParse({
      goalType: 'custom',
      targetSlug: null,
      targetLabel: ' ',
      targetDate: null,
      weeklyMinutes: 10,
      knowledgeLevel: 'starting',
      priorityAreas: [],
    }).success).toBe(false);
  });
});
