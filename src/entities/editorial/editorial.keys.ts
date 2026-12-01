export const editorialKeys = {
  emailTemplates: (locale: string) => ['facodi', 'email-template-catalog', locale] as const,
  ifesReviewQueue: (userId: string) => ['facodi', 'ifes-editorial-review', userId] as const,
  ifesQuality: (userId: string) => ['facodi', 'ifes-editorial-quality', userId] as const,
  ifesResourceLinks: (userId: string, targetIds: string) => ['facodi', 'ifes-editorial-resource-links', userId, targetIds] as const,
};
