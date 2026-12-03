import { z } from 'zod';

export const COURSE_EMBLEMS = [
  'book', 'accounting', 'computing', 'psychology', 'neuroscience',
  'astronomy', 'mathematics', 'civil', 'biology', 'modeling',
  'marketing', 'networking', 'biochemistry', 'biomedicine', 'education',
  'design', 'communication', 'sports', 'economy', 'electronics',
  'management', 'english', 'positioning', 'heritage', 'administration',
  'signLanguage', 'factory', 'software', 'logistics', 'bioengineering',
  'marine', 'mechanical', 'hospitality', 'tourism',
] as const;
export type CourseEmblemKind = typeof COURSE_EMBLEMS[number];

const emblemSchema = z.enum(COURSE_EMBLEMS);
const metadataSchema = z.object({
  presentation: z.object({ emblem: emblemSchema.optional().catch(undefined) }).optional().catch(undefined),
}).catch({});

export function readCourseEmblem(metadata: unknown): CourseEmblemKind | undefined {
  return metadataSchema.parse(metadata).presentation?.emblem;
}
