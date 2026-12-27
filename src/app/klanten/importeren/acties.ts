"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { MAX_IMPORT, type ImportKlant } from "@/lib/klantenimport";
import { maakSupabaseServerClient } from "@/lib/supabase/server";

export async function klantenImporteren(
  klanten: ImportKlant[],
): Promise<{ fout: string } | { aantal: number }> {
  const supabase = await maakSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  if (!Array.isArray(klanten) || klanten.length === 0) return { fout: "Er zijn geen klanten om te importeren." };
  if (klanten.length > MAX_IMPORT) return { fout: `Importeer maximaal ${MAX_IMPORT} klanten per keer.` };

  // De databasefunctie controleert de rechten en voegt alles in één keer toe (of niets).
  const { data: aantal, error } = await supabase.rpc("klanten_importeren", { p_klanten: klanten });
  if (error) {
    if (error.code === "PGRST202") {
      return { fout: "De database is nog niet bijgewerkt: voer eerst 020_klanten_importeren.sql uit in Supabase." };
    }
    if (error.code === "42501") return { fout: "Je hebt geen rechten om klanten te importeren." };
    if (error.code === "23505") {
      return { fout: "Een klantnummer is intussen al gebruikt. Er is niets geïmporteerd. Vernieuw de pagina en kies het bestand opnieuw." };
    }
    return { fout: "Importeren is niet gelukt. Er is niets toegevoegd. Probeer het opnieuw." };
  }

  revalidatePath("/klanten");
  return { aantal: Number(aantal) };
}
