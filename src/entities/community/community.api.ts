import { supabase } from '@/shared/api/supabase/supabaseClient';
import { getSupabaseErrorMessage } from '@/shared/api/supabase/supabaseErrors';
import type { Database } from '@/integrations/supabase/types';

export type ParticipationInsert = Database['facodi']['Tables']['community_participation_requests']['Insert'];
export type ParticipationDecision = 'accepted' | 'rejected';

export async function listPendingParticipationRequests() {
  const { data, error } = await supabase.from('community_participation_requests')
    .select('id,submitted_by,interest,motivation,portfolio_url,consent_to_contact,created_at')
    .eq('review_status','pending')
    .order('created_at', { ascending: true })
    .limit(75);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return data ?? [];
}

/** Returns the rows actually moderated; callers treat anything other than one row as not applied. */
export async function reviewParticipationRequest(id: string, action: ParticipationDecision, explanation: string) {
  const { data, error } = await supabase.from('community_participation_requests')
    .update({ review_status: action, review_note: explanation.trim() || null })
    .eq('id',id).eq('review_status','pending').select('id');
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return data;
}

export async function listMyParticipationRequests(userId: string) {
  const { data, error } = await supabase.from('community_participation_requests')
    .select('id,interest,review_status,created_at,review_note')
    .eq('submitted_by', userId)
    .order('created_at', { ascending: false }).limit(25);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return data ?? [];
}

/** Returns the rows actually withdrawn; callers treat anything other than one row as unavailable. */
export async function withdrawParticipationRequest(id: string, userId: string) {
  const { data, error } = await supabase.from('community_participation_requests')
    .delete().eq('id', id).eq('submitted_by', userId).select('id');
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return data;
}

export async function submitParticipationRequest(request: ParticipationInsert) {
  const { error } = await supabase.from('community_participation_requests').insert(request);
  if (error) throw new Error(getSupabaseErrorMessage(error));
}
