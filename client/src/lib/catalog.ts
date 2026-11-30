import { createClient } from "@/lib/supabase/client";

function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}

export const supabase = isSupabaseConfigured() ? createClient() : null;
