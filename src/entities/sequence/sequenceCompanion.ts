import { z } from 'zod';

const sequenceCompanionSchema = z.object({
  slug: z.string(),
  title: z.string(),
  learningGoal: z.string().nullable(),
  guidingQuestions: z.array(z.string()),
  activity: z.string().nullable(),
  deliverable: z.string().nullable(),
  teacherApproved: z.boolean(),
});

export type SequenceCompanionGuide = z.infer<typeof sequenceCompanionSchema>;

export function readSequenceCompanionGuide(value: unknown): SequenceCompanionGuide | 'invalid' | null {
  if (value === null) return null;
  const guide = sequenceCompanionSchema.safeParse(value);
  return guide.success ? guide.data : 'invalid';
}
