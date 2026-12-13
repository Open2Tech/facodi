import { skipToken, useIsMutating, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { courseKeys } from '@/entities/course/course.keys';
import {
  getSchoolOutcomeReviewChecks,
  getSchoolOutcomeReviewContext,
  setSchoolOutcomeReviewCheck,
} from '@/entities/course/schoolOutcomeReview.api';
import type { CriterionIndex, SchoolOutcomeReviewContext } from '@/entities/course/schoolOutcomeReview';

export function useSchoolOutcomeReview(ownerId: string, outcomeId: string, open: boolean) {
  const client = useQueryClient();
  const contextKey = courseKeys.outcomeReviewContext(ownerId, outcomeId);
  const reads = {
    staleTime: 0,
    retry: false,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
    networkMode: 'always',
  } as const;
  const contextQuery = useQuery({
    ...reads,
    queryKey: contextKey,
    queryFn: ({ signal }) => getSchoolOutcomeReviewContext(outcomeId, signal),
    enabled: open,
  });
  const context = contextQuery.isSuccess && !contextQuery.isFetching ? contextQuery.data : null;
  const checkQuery = useQuery({
    ...reads,
    queryKey: courseKeys.outcomeReviewChecks(ownerId, outcomeId, context?.fingerprint ?? ''),
    queryFn: context ? ({ signal }) => getSchoolOutcomeReviewChecks(ownerId, context, signal) : skipToken,
    enabled: open && !!context,
  });
  const save = useMutation({
    mutationKey: contextKey,
    networkMode: 'always',
    mutationFn: ({ rendered, index, checked }: { rendered: SchoolOutcomeReviewContext; index: CriterionIndex; checked: boolean }) =>
      setSchoolOutcomeReviewCheck(ownerId, rendered, index, checked),
    onSuccess: async (confirmed, { rendered }) => {
      const key = courseKeys.outcomeReviewChecks(ownerId, outcomeId, rendered.fingerprint);
      // A read started by reopening the disclosure must not overwrite a newer write.
      if (client.getQueryData(key) !== undefined) {
        await client.cancelQueries({ queryKey: key, exact: true });
        client.setQueryData<readonly CriterionIndex[]>(key, previous => previous === undefined ? undefined : confirmed);
      }
    },
  });
  const saving = useIsMutating({ mutationKey: contextKey, exact: true }) > 0;
  const ready = context && checkQuery.isSuccess && !checkQuery.isFetching
    ? { context, checked: checkQuery.data }
    : null;
  return {
    ready,
    unavailable: contextQuery.isSuccess && !contextQuery.isFetching && contextQuery.data === null,
    readError: !contextQuery.isFetching && (contextQuery.isError || (!!context && !checkQuery.isFetching && checkQuery.isError)),
    saving,
    saveError: save.isError,
    reload: () => {
      save.reset();
      void contextQuery.refetch();
    },
    setCheck: (index: CriterionIndex, checked: boolean) => {
      if (!open || !ready || save.isError || client.isMutating({ mutationKey: contextKey, exact: true })) return;
      save.mutate({ rendered: ready.context, index, checked });
    },
  };
}
