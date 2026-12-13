import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { editorialKeys } from '@/entities/editorial/editorial.keys';
import {
  getEditorIfesCourseQuality, listEditorCourseReviewQueue, listLearningObjectLinks, recordEditorCourseReview,
} from '@/entities/course/ifesEditorialReview.api';
import {
  ifesCourseQualitySchema, ifesEditorialIssueSchema, type IfesReviewDecision,
} from '@/entities/course/ifesEditorialReview.schema';
import { postgresUuidSchema } from '@/shared/api/supabase/postgresUuid';

const QUEUE_LIMIT = 200;

export function useIfesReviewQueue(userId: string, courseCode: string) {
  return useQuery({
    queryKey: editorialKeys.ifesReviewQueue(userId),
    queryFn: async () => ifesEditorialIssueSchema.array().parse(await listEditorCourseReviewQueue(courseCode, QUEUE_LIMIT, 0)),
    staleTime: 30_000,
  });
}

export function useIfesCourseQuality(userId: string, courseCode: string) {
  return useQuery({
    queryKey: editorialKeys.ifesQuality(userId),
    queryFn: async () => ifesCourseQualitySchema.array().parse(await getEditorIfesCourseQuality(courseCode))[0] ?? null,
    staleTime: 30_000,
  });
}

export function useIfesResourceLinks(userId: string, ids: string[]) {
  return useQuery({
    queryKey: editorialKeys.ifesResourceLinks(userId, ids.join(',')),
    enabled: ids.length > 0,
    queryFn: async () => new Map((await listLearningObjectLinks(ids)).map(row => [row.id, row])),
  });
}

export function useRecordIfesReview(userId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (input: { key: string; decision: IfesReviewDecision; note: string }) =>
      postgresUuidSchema.parse(await recordEditorCourseReview(input.key, input.decision, input.note)),
    // Not awaited: callers close the confirmation before the refreshed queue would mark it stale.
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: editorialKeys.ifesReviewQueue(userId) });
      void client.invalidateQueries({ queryKey: editorialKeys.ifesQuality(userId) });
    },
  });
}
