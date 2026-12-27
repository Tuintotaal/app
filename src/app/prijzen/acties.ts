"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { centenNaarDecimaal, leesBedrag, leesPercentage } from "@/lib/geld";
import { BTW_TARIEVEN, EENHEDEN, SOORTEN, ZINNETJES } from "@/lib/prijzen";
import { maakSupabaseServerClient } from "@/lib/supabase/server";

export type FormulierStatus = {
  fout?: string;
  gelukt?: string;
  velden?: Record<string, string>;
};

const UUID = /^[0-9a-f-]{36}$/i;

function tekst(formulier: FormData, veld: string): string {
  return String(formulier.get(veld) ?? "").trim();
}

// Percentage (honderdsten) → "12.50" voor de database.
function percentageNaarDecimaal(honderdsten: number): string {
  return centenNaarDecimaal(honderdsten);
}

async function ingelogdeSupabase() {
  const supabase = await maakSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");
  return supabase;
}

function vertaalFout(bericht: string): string {
  if (bericht.includes("row-level security")) return "Je hebt geen rechten om de prijslijst te wijzigen.";
  return "Opslaan is niet gelukt. Controleer je internetverbinding en probeer het opnieuw.";
}

// ---------- Artikelen ----------

const ARTIKEL_VELDEN = [
  "groep_id",
  "naam",
  "eenheid",
  "inkoopprijs",
  "opslag",
  "verkoopprijs",
  "btw",
  "favoriet",
  "notities",
] as const;

export async function artikelOpslaan(
  _vorige: FormulierStatus,
  formulier: FormData,
): Promise<FormulierStatus> {
  const supabase = await ingelogdeSupabase();
  const ingevuld = Object.fromEntries(ARTIKEL_VELDEN.map((v) => [v, tekst(formulier, v)]));
  const fout = (bericht: string) => ({ fout: bericht, velden: ingevuld });

  const id = tekst(formulier, "id");
  const groepId = tekst(formulier, "groep_id");
  const naam = tekst(formulier, "naam");
  const eenheid = tekst(formulier, "eenheid");
  const inkoop = leesBedrag(tekst(formulier, "inkoopprijs"));
  const opslag = leesPercentage(tekst(formulier, "opslag"));
  const verkoop = leesBedrag(tekst(formulier, "verkoopprijs"));
  const btw = Number(tekst(formulier, "btw"));

  if (!UUID.test(groepId)) return fout("Kies een groep.");
  if (!naam) return fout("Vul een omschrijving in.");
  if (!(EENHEDEN as readonly string[]).includes(eenheid)) return fout("Kies een eenheid.");
  if (inkoop === undefined) return fout("De inkoopprijs klopt niet. Typ bijvoorbeeld 12,50.");
  if (opslag === undefined) return fout("De opslag klopt niet. Typ bijvoorbeeld 25.");
  if (verkoop === undefined) return fout("De verkoopprijs klopt niet. Typ bijvoorbeeld 12,50.");
  if (inkoop === null && verkoop === null) return fout("Vul een inkoopprijs of een verkoopprijs in.");
  if (!(BTW_TARIEVEN as readonly number[]).includes(btw)) return fout("Kies een btw-tarief.");

  // Met inkoopprijs rekent de database de verkoopprijs zelf uit.
  // Een andere groep geeft het artikel in de database een nieuwe code.
  const gegevens = {
    groep_id: groepId,
    naam,
    eenheid,
    inkoopprijs: inkoop === null ? null : centenNaarDecimaal(inkoop),
    opslag: inkoop === null || opslag === null ? null : percentageNaarDecimaal(opslag),
    verkoopprijs: centenNaarDecimaal(verkoop ?? 0),
    btw,
    favoriet: formulier.get("favoriet") === "on",
    notities: tekst(formulier, "notities") || null,
  };

  if (id) {
    if (!UUID.test(id)) return fout("Dit artikel bestaat niet.");
    const { error } = await supabase.from("prijsitems").update(gegevens).eq("id", id);
    if (error) return fout(vertaalFout(error.message));
  } else {
    const { error } = await supabase.from("prijsitems").insert(gegevens);
    if (error) return fout(vertaalFout(error.message));
  }

  revalidatePath("/prijzen");
  redirect("/prijzen");
}

export async function artikelVerwijderen(id: string): Promise<FormulierStatus> {
  if (!UUID.test(id)) return { fout: "Dit artikel bestaat niet." };
  const supabase = await ingelogdeSupabase();

  const { error } = await supabase.from("prijsitems").delete().eq("id", id);
  if (error) {
    return {
      fout: error.code === "23503"
        ? "Dit artikel wordt al gebruikt in een offerte of werkbon en kan niet worden verwijderd."
        : vertaalFout(error.message),
    };
  }

  revalidatePath("/prijzen");
  redirect("/prijzen");
}

export async function favorietZetten(id: string, favoriet: boolean): Promise<FormulierStatus> {
  if (!UUID.test(id)) return { fout: "Dit artikel bestaat niet." };
  const supabase = await ingelogdeSupabase();
  const { error } = await supabase.from("prijsitems").update({ favoriet }).eq("id", id);
  if (error) return { fout: vertaalFout(error.message) };
  revalidatePath("/prijzen");
  return {};
}

// ---------- Groepen ----------

export async function groepVerwijderen(id: string): Promise<FormulierStatus> {
  if (!UUID.test(id)) return { fout: "Deze groep bestaat niet." };
  const supabase = await ingelogdeSupabase();

  const { error } = await supabase.from("prijsgroepen").delete().eq("id", id);
  if (error) {
    return {
      fout: error.code === "23503"
        ? "Er staan nog artikelen in deze groep. Verwijder die eerst."
        : vertaalFout(error.message),
    };
  }

  revalidatePath("/prijzen");
  revalidatePath("/prijzen/groepen");
  return {};
}

export async function groepOpslaan(
  _vorige: FormulierStatus,
  formulier: FormData,
): Promise<FormulierStatus> {
  const supabase = await ingelogdeSupabase();
  const ingevuld = Object.fromEntries(
    ["naam", "soort", "standaard_opslag", "standaard_btw", "standaard_zin"].map((v) => [v, tekst(formulier, v)]),
  );
  const fout = (bericht: string) => ({ fout: bericht, velden: ingevuld });

  const id = tekst(formulier, "id");
  const naam = tekst(formulier, "naam");
  const opslag = leesPercentage(tekst(formulier, "standaard_opslag"));
  const btw = Number(tekst(formulier, "standaard_btw"));
  const ookArtikelen = formulier.get("toepassen") === "on";

  if (!naam) return fout("Vul een naam in.");
  if (opslag === undefined) return fout("De opslag klopt niet. Typ bijvoorbeeld 25.");
  if (!(BTW_TARIEVEN as readonly number[]).includes(btw)) return fout("Kies een btw-tarief.");
  const soort = tekst(formulier, "soort");
  if (!(SOORTEN as readonly string[]).includes(soort)) return fout("Kies een soort.");

  const gegevens = {
    naam,
    soort,
    standaard_opslag: percentageNaarDecimaal(opslag ?? 0),
    standaard_btw: btw,
    standaard_zin: (ZINNETJES as readonly string[]).includes(tekst(formulier, "standaard_zin")) ? tekst(formulier, "standaard_zin") : null,
  };

  if (id) {
    if (!UUID.test(id)) return fout("Deze groep bestaat niet.");
    const { error } = await supabase.from("prijsgroepen").update(gegevens).eq("id", id);
    if (error) return fout(vertaalFout(error.message));

    if (ookArtikelen) {
      // Alleen artikelen met een inkoopprijs krijgen de nieuwe opslag; de verkoopprijs rekent de database opnieuw uit.
      const { error: artikelFout } = await supabase
        .from("prijsitems")
        .update({ opslag: gegevens.standaard_opslag })
        .eq("groep_id", id)
        .not("inkoopprijs", "is", null);
      if (artikelFout) return fout(vertaalFout(artikelFout.message));
    }
  } else {
    const { error } = await supabase.from("prijsgroepen").insert(gegevens);
    if (error) return fout(vertaalFout(error.message));
  }

  revalidatePath("/prijzen");
  revalidatePath("/prijzen/groepen");
  return {
    gelukt: id
      ? ookArtikelen
        ? "Opgeslagen, en de opslag is toegepast op alle artikelen met een inkoopprijs."
        : "Opgeslagen."
      : "Groep toegevoegd.",
  };
}
