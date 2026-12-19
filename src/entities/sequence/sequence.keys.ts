const publicSequenceKey = ['facodi', 'sequences', 'public'] as const;

export const sequenceKeys = {
  public: publicSequenceKey,
  directory: [...publicSequenceKey, 'directory'] as const,
  culture: [...publicSequenceKey, 'culture'] as const,
  schoolStarterRecommendations: [...publicSequenceKey, 'school-starter-recommendations'] as const,
  list: (unitCode: string | null) => ['facodi', 'sequences', 'public', unitCode ?? 'all'] as const,
  bySlugs: (slugs: readonly string[]) => ['facodi', 'sequences', 'public', 'slugs', slugs] as const,
  forUnitPath: (courseSlug: string, unitSlug: string) => ['facodi', 'sequences', 'public', 'unit-path', courseSlug, unitSlug] as const,
  challengeCompletions: (slug: string, month: string) => [...publicSequenceKey, 'challenge', slug, month] as const,
  detail: (slug: string) => ['facodi', 'sequence', slug] as const,
  editorOrder: (slug: string) => ['facodi', 'editor', 'sequence-order', slug] as const,
  forVideo: (videoId: string) => ['facodi', 'sequences', 'public', 'video', videoId] as const,
  videoCompletion: (userId: string, videoId: string) => ['facodi', 'private', userId, 'sequence-progress', 'video', videoId] as const,
  progressAll: (userId: string) => ['facodi', 'private', userId, 'sequence-progress'] as const,
  progress: (userId: string, playlistId: string) => ['facodi', 'private', userId, 'sequence-progress', playlistId] as const,
  overview: (userId: string) => ['facodi', 'private', userId, 'sequence-progress', 'overview'] as const,
  milestones: (userId: string) => ['facodi', 'private', userId, 'sequence-progress', 'milestones'] as const,
  completedSummaries: (userId: string, ids: readonly string[]) => ['facodi', 'private', userId, 'sequence-progress', 'completed-summaries', ids] as const,
};
