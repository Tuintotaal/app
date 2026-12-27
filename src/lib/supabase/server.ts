import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

// Verbinding met Supabase op de server, met de inlogsessie van de gebruiker.
// Maak per verzoek een nieuwe aan.
export async function maakSupabaseServerClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Vanuit een pagina kunnen geen cookies worden gezet; de proxy ververst de sessie al.
          }
        },
      },
    },
  );
}
