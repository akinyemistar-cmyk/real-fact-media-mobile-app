
import { createClient } from '@supabase/supabase-js';

const MAIN_SUPABASE_URL =
  'https://paawanplimepejzuvmnf.supabase.co';

const MAIN_SUPABASE_KEY =
  'sb_publishable_zd-p587vEG9Rv1SIz8p3Iw_k3evwdj1';

export const mainSupabaseClient = createClient(
  MAIN_SUPABASE_URL,
  MAIN_SUPABASE_KEY,
  {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  }
);
