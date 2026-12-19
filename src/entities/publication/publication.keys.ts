import type { PublicationLocale } from './publication';

export const publicationKeys = {
  all: () => ['facodi', 'publications'] as const,
  published: (locale: PublicationLocale, filter: { category?: string; profileId?: string; limit?: number } = {}) =>
    [...publicationKeys.all(), 'published', locale, filter.category ?? '', filter.profileId ?? '', filter.limit ?? 0] as const,
  detail: (slug: string) => [...publicationKeys.all(), 'detail', slug] as const,
  person: (slug: string) => ['facodi', 'public-person', slug] as const,
  editorAll: (userId: string) => ['facodi', 'editor-publications', userId] as const,
  editorList: (userId: string) => [...publicationKeys.editorAll(userId), 'list'] as const,
  editorDetail: (userId: string, id: string) => [...publicationKeys.editorAll(userId), 'detail', id] as const,
  editorProfiles: (userId: string) => [...publicationKeys.editorAll(userId), 'profiles'] as const,
};
