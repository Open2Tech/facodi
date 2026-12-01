export const communityKeys = {
  participation: () => ['facodi', 'community-participation'] as const,
  editorPending: () => ['facodi', 'community-participation', 'editor-pending'] as const,
  mine: (userId: string | undefined) => ['facodi', 'community-participation', 'mine', userId] as const,
};
