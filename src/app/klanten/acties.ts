"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { maakSupabaseServerClient } from "@/lib/supabase/server";

export type FormulierStatus = {
  fout?: string;
  velden?: Record<string, string>;
};

const VELDEN = ["naam", "adres", "postcode", "plaats", "telefoon", "email", "notities"] as const;

// Leeg veld → null, anders de ingevulde tekst zonder spaties voor/achter.
function lees(formulier: FormData, veld: string): string | null {
  const waarde = String(formulier.get(veld) ?? "").trim();
  return waarde === "" ? null : waarde;
}

async function ingelogdeSupabase() {
  const supabase = await maakSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");
  return supabase;
}

function vertaalFout(bericht: string): string {
  if (bericht.includes("row-level security")) {
    return "Je hebt geen rechten om klanten te wijzigen.";
  }
  return "Opslaan is niet gelukt. Controleer je internetverbinding en probeer het opnieuw.";
}

// Nieuwe klant toevoegen of bestaande klant wijzigen (als er een id is).
export async function klantOpslaan(
  _vorige: FormulierStatus,
  formulier: FormData,
): Promise<FormulierStatus> {
  const supabase = await ingelogdeSupabase();

  const id = lees(formulier, "id");
  const gegevens = Object.fromEntries(VELDEN.map((veld) => [veld, lees(formulier, veld)]));
  const ingevuld = Object.fromEntries(
    VELDEN.map((veld) => [veld, String(formulier.get(veld) ?? "")]),
  );

  if (!gegevens.naam) {
    return { fout: "Vul een naam in.", velden: ingevuld };
  }
  if (gegevens.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(gegevens.email)) {
    return { fout: "Dit e-mailadres klopt niet.", velden: ingevuld };
  }

  let klantId = id;
  if (id) {
    const { error } = await supabase.from("klanten").update(gegevens).eq("id", id);
    if (error) return { fout: vertaalFout(error.message), velden: ingevuld };
  } else {
    const { data, error } = await supabase
      .from("klanten")
      .insert(gegevens)
      .select("id")
      .single();
    if (error) return { fout: vertaalFout(error.message), velden: ingevuld };
    klantId = data.id;
  }

  revalidatePath("/klanten");
  revalidatePath(`/klanten/${klantId}`);
  redirect(`/klanten/${klantId}`);
}

export async function klantVerwijderen(id: string): Promise<FormulierStatus> {
  const supabase = await ingelogdeSupabase();

  const { error } = await supabase.from("klanten").delete().eq("id", id);
  if (error) {
    return {
      fout: error.code === "23503"
        ? "Deze klant heeft nog projecten of facturen en kan niet worden verwijderd."
        : vertaalFout(error.message),
    };
  }

  revalidatePath("/klanten");
  redirect("/klanten");
}
