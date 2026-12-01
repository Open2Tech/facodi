import { supabase } from '@/shared/api/supabase/supabaseClient';
import { getSupabaseErrorMessage } from '@/shared/api/supabase/supabaseErrors';
import type { Database } from '@/integrations/supabase/types';

type Functions = Database['facodi']['Functions'];
type ReceiptVersion = { p_receipt: string; p_version: string };
/** Non-pass decisions send nulls; generated RPC args do not model SQL nullability. */
export type CurationReviewArgs = ReceiptVersion & {
  p_decision: string; p_evidence: string; p_attested: boolean;
  p_syllabus_url: string | null; p_order_id: string | null; p_qc_ids: number[] | null;
};

/** Returns the raw dashboard payload; callers validate the versioned contract. */
export async function fetchKnowledgeFactoryDashboard(days: number) {
  const { data, error } = await supabase.rpc('kf_dashboard_v1', { p_days: days });
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return data;
}

/** Returns raw curation receipts; callers validate the versioned contract. */
export async function listCurationEditorialReceipts() {
  const { data, error } = await supabase.rpc('kf_list_curation_editorial_v1');
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return data;
}

export async function recordCurationEditorial(args: CurationReviewArgs) {
  const { data, error } = await supabase.rpc('kf_record_curation_editorial_v1',
    args as Functions['kf_record_curation_editorial_v1']['Args']);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return data;
}

export async function authorizeCurationEditorial(args: ReceiptVersion & { p_confirm: boolean }) {
  const { data, error } = await supabase.rpc('kf_authorize_curation_editorial_v1', args);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return data;
}

export async function revokeCurationEditorial(args: ReceiptVersion) {
  const { data, error } = await supabase.rpc('kf_revoke_curation_editorial_v1', args);
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return data;
}
