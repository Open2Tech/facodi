import { supabase } from '@/shared/api/supabase/supabaseClient';
import { getSupabaseErrorMessage } from '@/shared/api/supabase/supabaseErrors';

// kf_dashboard_v1 is not in the generated database types yet; keep a narrow typed wrapper.
type KfDashboardClient = {
  rpc: (name: 'kf_dashboard_v1', args: { p_days: number }) =>
    Promise<{ data: unknown; error: { message: string } | null }>;
};

/** Returns the raw dashboard payload; callers validate the versioned contract. */
export async function fetchKnowledgeFactoryDashboard(days: number): Promise<unknown> {
  const { data, error } = await (supabase as unknown as KfDashboardClient).rpc('kf_dashboard_v1', { p_days: days });
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return data;
}
