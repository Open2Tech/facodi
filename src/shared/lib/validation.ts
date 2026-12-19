import { z } from 'zod';
import { safeExternalUrl } from '@/shared/lib/navigation';
import { LANGUAGE_CODES } from '@/i18n/languages';

/**
 * Shared validation schemas for consistent validation across the application
 * Following the DRY principle to eliminate duplicate validation logic
 */

// Email validation
export const emailSchema = z.string().email('auth.error.invalidEmail');

// Password validation (minimum 6 characters)
export const passwordSchema = z.string().min(6, 'auth.error.passwordMinLength');

// Username validation (minimum 3 characters)
export const usernameSchema = z.string().min(3, 'auth.error.usernameMinLength');

// Optional username (allows empty string or meets minimum requirements)
export const optionalUsernameSchema = usernameSchema.optional().or(z.literal(''));

/**
 * Password confirmation refinement
 * Use this to validate that password and confirmPassword match
 * 
 * @example
 * const schema = z.object({
 *   password: passwordSchema,
 *   confirmPassword: passwordSchema,
 * }).refine(...passwordMatchRefinement);
 */
export const passwordMatchRefinement = {
  check: (data: { password: string; confirmPassword: string }) => 
    data.password === data.confirmPassword,
  message: 'auth.resetPassword.error.passwordMismatch',
  path: ['confirmPassword'] as const,
};

/**
 * Helper to create a password confirmation schema
 * Automatically includes password match validation
 */
export const createPasswordConfirmationSchema = (messageKey = 'auth.resetPassword.error.passwordMismatch') =>
  z.object({
    password: passwordSchema,
    confirmPassword: passwordSchema,
  }).refine(
    (data) => data.password === data.confirmPassword,
    {
      message: messageKey,
      path: ['confirmPassword'],
    }
  );

export const loginSchema = z.object({ email: emailSchema, password: z.string().min(1, 'validation.required') });
export const signInFormSchema = loginSchema.extend({ name: z.string() });
export const signupSchema = z.object({
  name: z.string().trim().min(1, 'validation.required').max(200, 'validation.tooLong'),
  email: emailSchema,
  password: passwordSchema,
});
export const resetRequestSchema = z.object({ email: emailSchema });
export const profileSchema = signupSchema.omit({ password: true });

const optionalUrl = z.string().trim().refine(
  (value) => !value || !!safeExternalUrl(value),
  'validation.url',
);
export const contentSchema = z.object({
  title: z.string().trim().min(1, 'validation.required').max(500, 'validation.tooLong'),
  slug: z.string().trim().min(1, 'validation.required').max(500, 'validation.tooLong')
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'validation.slug'),
  language: z.string().trim().min(2, 'validation.required').max(16, 'validation.tooLong'),
  description: z.string().max(100000, 'validation.tooLong'),
  summary: z.string().max(5000, 'validation.tooLong'),
  course_id: z.union([z.uuid(), z.literal('')]),
  learning_object_id: z.union([z.uuid(), z.literal('')]),
  object_type: z.string().trim().min(1, 'validation.required').max(80, 'validation.tooLong'),
  source_url: optionalUrl,
});
export type ContentFormValues = z.infer<typeof contentSchema>;

export const noteSchema = z.object({
  title: z.string().trim().min(1, 'validation.required').max(160, 'validation.tooLong'),
  tags: z.string().max(400, 'validation.tooLong'),
  body: z.string().max(8000, 'validation.tooLong'),
});
export type NoteFormValues = z.infer<typeof noteSchema>;

/** Limits mirror the facodi.resource_suggestions constraints. */
export const resourceSuggestionSchema = z.object({
  title: z.string().trim().min(3, 'validation.tooShort').max(200, 'validation.tooLong'),
  author: z.string().trim().max(160, 'validation.tooLong'),
  license: z.string().trim().max(80, 'validation.tooLong'),
  objectType: z.enum(['video', 'document', 'external_resource']),
  language: z.union([z.enum(LANGUAGE_CODES), z.literal('')]),
  tags: z.string().max(400, 'validation.tooLong'),
  // Catalogue IDs may be deterministically derived PostgreSQL UUIDs.
  courseId: z.union([z.guid(), z.literal('')]),
  unitId: z.union([z.guid(), z.literal('')]),
  note: z.string().max(500, 'validation.tooLong'),
  licenseDeclared: z.literal(true, 'suggest.errors.declaration'),
  attributionDeclared: z.literal(true, 'suggest.errors.declaration'),
});
export type ResourceSuggestionFormValues = z.infer<typeof resourceSuggestionSchema>;


/** Explicit reviewer attestations for the reviewed cultural video release contract. */
export const cultureReleaseReviewSchema = z.object({
  identity_confirmed: z.literal(true),
  publisher_rights_confirmed: z.literal(true),
  audience_checked: z.literal(true),
  framing_checked: z.literal(true),
  original_source_access_checked: z.literal(true),
  independent_review_attested: z.literal(true),
});
export const cultureReleaseDecisionSchema = z.object({
  review: cultureReleaseReviewSchema,
  note: z.string().trim().min(20, 'validation.tooShort').max(2000, 'validation.tooLong'),
});
export type CultureReleaseDecision = z.infer<typeof cultureReleaseDecisionSchema>;

const sitePathOrUrl = (value: string) => (value.startsWith('/') && !value.startsWith('//')) || !!safeExternalUrl(value);
/** One reference per line as `label | url`; the last `|` separates the URL so labels may contain one. */
export const sourceLinesSchema = z.string().max(20000, 'validation.tooLong').refine(text => text.split('\n').every(line => {
  if (!line.trim()) return true;
  const at = line.lastIndexOf('|');
  return at > 0 && !!line.slice(0, at).trim() && sitePathOrUrl(line.slice(at + 1).trim());
}), 'editorPublications.errors.sources');

/** One figure per line as `value | label` with an optional trailing `| https://source`. */
export const keyFactLinesSchema = z.string().max(5000, 'validation.tooLong').refine(text => text.split('\n').every(line => {
  if (!line.trim()) return true;
  const parts = line.split('|').map(part => part.trim());
  if (parts.length < 2 || !parts[0] || !parts[1]) return false;
  const last = parts[parts.length - 1];
  return parts.length === 2 || !/^https?:/i.test(last) || !!safeExternalUrl(last);
}), 'editorPublications.errors.keyFacts');

const translationSchema = z.object({
  title: z.string().trim().max(220, 'validation.tooLong').refine(value => !value || value.length >= 3, 'validation.tooShort'),
  summary: z.string().max(600, 'validation.tooLong'),
  body_html: z.string().max(200000, 'validation.tooLong'),
});

export const publicationSchema = z.object({
  title: z.string().trim().min(3, 'validation.tooShort').max(220, 'validation.tooLong'),
  slug: contentSchema.shape.slug,
  category: z.enum(['update', 'milestone', 'event', 'partnership', 'initiative', 'story', 'announcement']),
  original_language: z.enum(['pt', 'en', 'es', 'fr']),
  summary: z.string().trim().min(1, 'validation.required').max(600, 'validation.tooLong'),
  body_html: z.string().max(200000, 'validation.tooLong'),
  published_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'validation.required'),
  date_precision: z.enum(['day', 'month', 'year']),
  cover_image_url: z.string().trim().refine(value => !value || (sitePathOrUrl(value) && !value.startsWith('http:')), 'validation.url'),
  cover_image_alt: z.string().trim().max(300, 'validation.tooLong'),
  tags: z.string().max(500, 'validation.tooLong'),
  sources: sourceLinesSchema,
  key_facts: keyFactLinesSchema,
  seo_title: z.string().trim().max(70, 'validation.tooLong'),
  seo_description: z.string().trim().max(170, 'validation.tooLong'),
  translations: z.object({ pt: translationSchema, en: translationSchema, es: translationSchema, fr: translationSchema }),
  people: z.array(z.object({
    profile_id: z.uuid('validation.required'),
    role: z.enum(['author', 'contributor', 'reviewer', 'translator', 'curator', 'maintainer', 'subject', 'institution']),
  })).max(30).refine(rows => new Set(rows.map(row => `${row.profile_id}:${row.role}`)).size === rows.length, 'editorPublications.errors.duplicateCredit'),
}).refine(values => !values.cover_image_url || !!values.cover_image_alt, { message: 'editorPublications.errors.coverAlt', path: ['cover_image_alt'] });
export type PublicationFormValues = z.infer<typeof publicationSchema>;
