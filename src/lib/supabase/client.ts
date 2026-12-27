import { createBrowserClient } from "@supabase/ssr";

// Verbinding met Supabase vanuit de browser (bijvoorbeeld voor inloggen).
export function maakSupabaseClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
}
