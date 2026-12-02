import { createBrowserClient } from "@supabase/ssr";

function getSupabaseKey(): string | undefined {
  return (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}

export function createClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = getSupabaseKey();

  if (!supabaseUrl || !supabaseKey) {
    // Return standard browser client with fallback/dummy if not configured
    return createBrowserClient(
      supabaseUrl || "https://placeholder-meshforge.supabase.co",
      supabaseKey || "placeholder-key",
    );
  }

  return createBrowserClient(supabaseUrl, supabaseKey);
}

export function isSupabaseConfigured(): boolean {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = getSupabaseKey();
  return Boolean(
    supabaseUrl &&
    supabaseKey &&
    supabaseUrl !== "https://placeholder-meshforge.supabase.co" &&
    !supabaseUrl.includes("placeholder"),
  );
}
