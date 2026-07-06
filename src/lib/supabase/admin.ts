import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

// Service-role Supabase client for trusted server contexts only (API routes such
// as the ElevenLabs webhook and the call trigger). It bypasses Row Level
// Security, so it must never be imported into client components. The service role
// key is server-only and is never exposed with a NEXT_PUBLIC_ prefix.
export function createAdminClient() {
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    },
  );
}
