"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { maakSupabaseServerClient } from "@/lib/supabase/server";

export type FormulierStatus = { fout?: string; gelukt?: string };

const TEKSTVELDEN = [
  "naam",
  "adres",
  "postcode",
  "plaats",
  "telefoon",
  "email",
  "website",
  "kvk",
  "btw_nummer",
  "iban",
  "offerte_inleiding",
  "offerte_afsluiting",
  "factuur_mailtekst",
] as const;

export async function bedrijfOpslaan(_vorige: FormulierStatus, formulier: FormData): Promise<FormulierStatus> {
  const supabase = await maakSupabaseServerClient();
  const { data: sessie } = await supabase.auth.getClaims();
  if (!sessie?.claims) redirect("/login");

  const gegevens: Record<string, string | number | null> = {};
  for (const veld of TEKSTVELDEN) {
    const waarde = String(formulier.get(veld) ?? "").trim();
    gegevens[veld] = waarde === "" ? null : waarde;
  }
  if (!gegevens.naam) return { fout: "Vul de bedrijfsnaam in." };
  if (gegevens.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(gegevens.email))) {
    return { fout: "Het e-mailadres klopt niet." };
  }
  if (gegevens.iban) gegevens.iban = String(gegevens.iban).replace(/\s/g, "").toUpperCase();

  for (const veld of ["betaaltermijn_dagen", "offerte_geldig_dagen"] as const) {
    const getal = Number(String(formulier.get(veld) ?? "").trim());
    if (!Number.isInteger(getal) || getal < (veld === "offerte_geldig_dagen" ? 1 : 0) || getal > 365) {
      return { fout: "Vul bij de termijnen een aantal dagen in (bijvoorbeeld 14 of 30)." };
    }
    gegevens[veld] = getal;
  }

  for (const veld of ["uurtarief_onderhoud_id", "uurtarief_aanleg_id"] as const) {
    const waarde = String(formulier.get(veld) ?? "").trim();
    if (waarde && !/^[0-9a-f-]{36}$/i.test(waarde)) return { fout: "Kies een geldig uurtarief." };
    gegevens[veld] = waarde || null;
  }

  const { error } = await supabase.from("bedrijf").update(gegevens).eq("id", 1);
  if (error) {
    return {
      fout: error.message.includes("row-level security")
        ? "Je hebt geen rechten om de bedrijfsgegevens te wijzigen."
        : "Opslaan is niet gelukt. Controleer je internetverbinding en probeer het opnieuw.",
    };
  }

  revalidatePath("/instellingen");
  return { gelukt: "Bedrijfsgegevens opgeslagen." };
}
