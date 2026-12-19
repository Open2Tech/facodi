export const PUBLIC_LEARNING_OBJECT_STATUSES = ['active', 'published'] as const;

export function isPublicLearningObject(object: { published: boolean; status: string }): boolean {
  return object.published && PUBLIC_LEARNING_OBJECT_STATUSES.some(status => status === object.status);
}
