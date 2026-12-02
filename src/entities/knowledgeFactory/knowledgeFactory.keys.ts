export const knowledgeFactoryKeys = {
  coverage: (userId: string | undefined) => ['facodi', 'kf-educational-coverage', userId] as const,
  dashboard: (userId: string | undefined, days: number) => ['facodi', 'kf-dashboard', userId, days] as const,
  curationEditorial: (userId: string) => ['facodi', 'kf-curation-editorial', userId] as const,
};
