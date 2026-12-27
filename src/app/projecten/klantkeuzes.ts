import "server-only";
import { maakSupabaseServerClient } from "@/lib/supabase/server";
import type { KlantKeuze } from "./ProjectFormulier";

// Alle klanten voor het keuzemenu in het projectformulier, op naam gesorteerd.
export async function haalKlantKeuzes(): Promise<KlantKeuze[]> {
  const supabase = await maakSupabaseServerClient();
  const { data } = await supabase
    .from("klanten")
    .select("id, naam, klantnummer, adres, postcode, plaats");
  return ((data ?? []) as KlantKeuze[]).sort((a, b) =>
    a.naam.localeCompare(b.naam, "nl", { sensitivity: "base" }),
  );
}
