import type { CultureParams } from '@/entities/culture/culture';
import { facodiQueryKey } from '@/entities/facodi/queryKey';

const videoReviewQueue = (userId: string) => [...facodiQueryKey, 'private', userId, 'culture-review'] as const;

export const cultureKeys = {
  facets: () => [...facodiQueryKey, 'culture', 'facets', 'public'] as const,
  resources: (params: CultureParams) => [...facodiQueryKey, 'culture', 'public', params] as const,
  workCredits: (learningObjectId: string) => [...facodiQueryKey, 'culture', 'public', 'credits', learningObjectId] as const,
  creditedWorks: (profileId: string) => [...facodiQueryKey, 'culture', 'public', 'credited-works', profileId] as const,
  videoReviewQueue,
  videoReview: (userId: string, page: number) => [...videoReviewQueue(userId), page] as const,
  pathReview: (userId: string) => [...facodiQueryKey, 'private', userId, 'culture-path-review'] as const,
};
