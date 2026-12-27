"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isIsoDatum, maandagVan } from "@/lib/datum";
import { isKwartier } from "@/lib/registraties";
import { maakSupabaseServerClient } from "@/lib/supabase/server";

export type FormulierStatus = { fout?: string; velden?: Record<string, string> };

const UUID = /^[0-9a-f-]{36}$/i;

function tekst(f: FormData, veld: string): string {
  return String(f.get(veld) ?? "").trim();
}

async function ingelogdeSupabase() {
  const supabase = await maakSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");
  return supabase;
}

function ververs() {
  revalidatePath("/agenda");
  revalidatePath("/projecten");
  revalidatePath("/");
}

export async function afspraakOpslaan(_vorige: FormulierStatus, f: FormData): Promise<FormulierStatus> {
  const supabase = await ingelogdeSupabase();
  const ingevuld = Object.fromEntries(["datum", "begintijd", "keuze", "project_id", "klant_id", "notitie"].map((v) => [v, tekst(f, v)]));
  const fout = (bericht: string) => ({ fout: bericht, velden: ingevuld });

  const id = tekst(f, "id");
  const datum = tekst(f, "datum");
  const tijd = tekst(f, "begintijd");
  const keuze = tekst(f, "keuze");
  const projectId = tekst(f, "project_id");
  const klantId = tekst(f, "klant_id");

  if (!isIsoDatum(datum)) return fout("Vul een geldige datum in.");
  if (tijd && !isKwartier(tijd)) return fout("Kies een tijd op een heel kwartier.");
  if (keuze === "project" && !UUID.test(projectId)) return fout("Kies een project.");
  if (keuze === "klant" && !UUID.test(klantId)) return fout("Kies een klant.");
  if (keuze !== "project" && keuze !== "klant") return fout("Kies een project of een klant.");

  const gegevens = {
    datum,
    begintijd: tijd || null,
    project_id: keuze === "project" ? projectId : null,
    klant_id: keuze === "klant" ? klantId : null,
    notitie: tekst(f, "notitie") || null,
  };

  const { error } = id
    ? await supabase.from("afspraken").update(gegevens).eq("id", id)
    : await supabase.from("afspraken").insert(gegevens);
  if (error) {
    return fout(
      error.message.includes("row-level security")
        ? "Je hebt geen rechten om de agenda te wijzigen."
        : "Opslaan is niet gelukt. Controleer je internetverbinding en probeer het opnieuw.",
    );
  }

  ververs();
  redirect(`/agenda?week=${maandagVan(datum)}`);
}

export async function afspraakVerwijderen(id: string, datum: string): Promise<FormulierStatus> {
  if (!UUID.test(id)) return { fout: "Deze afspraak bestaat niet." };
  const supabase = await ingelogdeSupabase();
  const { error } = await supabase.from("afspraken").delete().eq("id", id);
  if (error) return { fout: "Verwijderen is niet gelukt. Probeer het opnieuw." };
  ververs();
  redirect(isIsoDatum(datum) ? `/agenda?week=${maandagVan(datum)}` : "/agenda");
}
