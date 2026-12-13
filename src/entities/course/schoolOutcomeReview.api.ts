import { supabase } from '@/shared/api/supabase/supabaseClient';
import { getSupabaseErrorMessage } from '@/shared/api/supabase/supabaseErrors';
import { outcomeCheckIdentity, parseSchoolOutcomeReviewContext, readConfirmedOutcomeChecks, type CriterionIndex, type SchoolOutcomeReviewContext } from './schoolOutcomeReview';

export async function getSchoolOutcomeReviewContext(outcomeId: string, signal?: AbortSignal) {
  const { data, error } = await supabase.rpc('school_outcome_review_context_v1', { p_outcome_id: outcomeId }).abortSignal(signal);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return parseSchoolOutcomeReviewContext(data, outcomeId);
}

export async function getSchoolOutcomeReviewChecks(ownerId: string, context: SchoolOutcomeReviewContext, signal?: AbortSignal) {
  return readChecks(ownerId, context, signal);
}

async function readChecks(ownerId: string, context: SchoolOutcomeReviewContext, signal?: AbortSignal, authorization?: string) {
  const request = supabase.from('school_outcome_review_checks')
    .select('user_id,outcome_id,content_fingerprint,criterion_index')
    .eq('user_id', ownerId).eq('outcome_id', context.outcomeId)
    .eq('content_fingerprint', context.fingerprint).order('criterion_index').abortSignal(signal);
  if (authorization) request.setHeader('Authorization', authorization);
  const { data, error } = await request;
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return readConfirmedOutcomeChecks(data, ownerId, context);
}

/** Send only the allowed identity columns. The owner is derived from the genuine JWT by RLS. */
export async function setSchoolOutcomeReviewCheck(ownerId: string, context: SchoolOutcomeReviewContext, index: CriterionIndex, checked: boolean) {
  const identity = outcomeCheckIdentity(context, index);
  const { data: session, error: sessionError } = await supabase.auth.getSession();
  if (sessionError || !session.session || session.session.user.is_anonymous || session.session.user.id !== ownerId) {
    throw new Error('School outcome review session changed');
  }
  // Bind the request to the verified owner even if the SDK session changes before fetch.
  const authorization = `Bearer ${session.session.access_token}`;
  const request = checked
    ? supabase.from('school_outcome_review_checks').upsert(identity, {
        onConflict: 'user_id,outcome_id,content_fingerprint,criterion_index', ignoreDuplicates: true,
      })
    : supabase.from('school_outcome_review_checks').delete()
        .eq('user_id', ownerId).eq('outcome_id', identity.outcome_id)
        .eq('content_fingerprint', identity.content_fingerprint).eq('criterion_index', identity.criterion_index);
  const response = await request.setHeader('Authorization', authorization);
  if (response.error) throw new Error(getSupabaseErrorMessage(response.error));
  const confirmed = await readChecks(ownerId, context, undefined, authorization);
  if (confirmed.includes(index) !== checked) throw new Error('School outcome review readback did not match');
  return confirmed;
}
