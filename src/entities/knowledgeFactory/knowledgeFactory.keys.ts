export const knowledgeFactoryKeys = {
  dashboard: (userId: string | undefined, days: number) => ['facodi', 'kf-dashboard', userId, days] as const,
};
