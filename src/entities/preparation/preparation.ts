import { z } from 'zod';

export const PREPARATION_GOAL_TYPES = ['enem', 'vestibular', 'national_exam', 'public_exam', 'custom'] as const;
export type PreparationGoalType = typeof PREPARATION_GOAL_TYPES[number];

export const PREPARATION_KNOWLEDGE_LEVELS = ['starting', 'developing', 'advanced'] as const;
export type PreparationKnowledgeLevel = typeof PREPARATION_KNOWLEDGE_LEVELS[number];

export interface PreparationGoal {
  id: string;
  userId: string;
  goalType: PreparationGoalType;
  targetSlug: string | null;
  targetLabel: string;
  targetDate: string | null;
  weeklyMinutes: number;
  knowledgeLevel: PreparationKnowledgeLevel;
  priorityAreas: string[];
  status: 'active' | 'archived';
  updatedAt: string;
}

export interface PreparationGoalInput {
  goalType: PreparationGoalType;
  targetSlug?: string | null;
  targetLabel: string;
  targetDate?: string | null;
  weeklyMinutes: number;
  knowledgeLevel: PreparationKnowledgeLevel;
  priorityAreas: string[];
}

export const preparationGoalInputSchema = z.object({
  goalType: z.enum(PREPARATION_GOAL_TYPES),
  targetSlug: z.string().min(1).max(160).nullable(),
  targetLabel: z.string().trim().min(2).max(160),
  targetDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  weeklyMinutes: z.number().int().min(30).max(2400),
  knowledgeLevel: z.enum(PREPARATION_KNOWLEDGE_LEVELS),
  priorityAreas: z.array(z.string().trim().min(1).max(80)).max(10),
});
