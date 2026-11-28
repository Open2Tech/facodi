import { z } from 'zod';

const section = z.enum([
  'curriculum_archive',
  'media_lab',
  'newsroom_challenge',
  'year_journey',
  'official_fuc',
]);

const presentationSchema = z.object({
  curriculum: z.enum(['terms', 'placements']).catch('terms'),
  unit_labels: z.enum(['curricular_units', 'editorial_steps', 'electives']).catch('curricular_units'),
  sections: z.array(z.unknown()).catch([]),
});

export function readCoursePresentation(metadata: unknown) {
  const { presentation } = z.object({ presentation: z.unknown().optional() }).catch({}).parse(metadata);
  const config = presentationSchema.parse(z.object({}).passthrough().catch({}).parse(presentation));
  const sections = config.sections.flatMap(value => {
    const result = section.safeParse(value);
    return result.success ? [result.data] : [];
  });
  return {
    curriculum: config.curriculum,
    unitLabels: config.unit_labels,
    sections: [...new Set(sections)],
  };
}
