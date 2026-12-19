export const preparationKeys = {
  mine: (userId: string) => ['facodi', 'private', userId, 'preparation-goal'] as const,
};
