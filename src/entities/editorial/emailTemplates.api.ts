import { supabase } from '@/shared/api/supabase/supabaseClient';
import { getSupabaseErrorMessage } from '@/shared/api/supabase/supabaseErrors';

export async function listFacodiEmailTemplates() {
  const { data, error } = await supabase.from('email_template_catalog')
    .select('template_key,locale,subject,body_html,site_origin,review_status,delivery_enabled,version')
    .eq('audience', 'facodi')
    .eq('locale','pt-PT')
    .order('template_key');
  if (error) throw new Error(getSupabaseErrorMessage(error));
  return data ?? [];
}
