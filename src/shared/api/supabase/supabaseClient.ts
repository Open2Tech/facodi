import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { getEnv } from '@/shared/config/env';

const { VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY } = getEnv();

/** The only browser Supabase client; FACODI data lives exclusively in the `facodi` schema. */
export const supabase = createClient<Database, 'facodi'>(VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY, {
  db: { schema: 'facodi' },
  auth: {
    storage: localStorage,
    persistSession: true,
    autoRefreshToken: true,
    flowType: 'pkce',
    detectSessionInUrl: false,
  },
});
