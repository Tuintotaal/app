"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { centenNaarDecimaal, decimaalNaarCenten, duizendstenNaarDecimaal, leesAantal } from "@/lib/geld";
import {
  isKwartier,
  leesTotaalUren,
  PAUZES,
  tijdNaarMinuten,
  UREN_OMSCHRIJVING,
  type Job,
  type RegistratieSoort,
} from "@/lib/registraties";
import { maakSupabaseServerClient } from "@/lib/supabase/server";

export type FormulierStatus = { fout?: string; velden?: Record<string, string> };

const UUID = /^[0-9a-f-]{36}$/i;
const DATUM = /^\d{4}-\d{2}-\d{2}$/;
const SOORTEN: RegistratieSoort[] = ["werkuren", "artikel", "materieel"];
const JOBS: Job[] = ["onderhoud", "aanleg", "meerwerk"];

function tekst(f: FormData, veld: string): string {
  return String(f.get(veld) ?? "").trim();
}

async function ingelogdeSupabase() {
  const supabase = await maakSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");
  return supabase;
}

function vertaalFout(bericht: string): string {
  if (bericht.includes("row-level security")) return "Je hebt geen rechten om registraties te wijzigen.";
  if (bericht.includes("gefactureerd")) return "Deze registratie is al gefactureerd en kan niet meer worden gewijzigd.";
  if (bericht.includes("werkuren_op_kwartieren")) return "Vul de uren in op hele kwartieren (bij van–tot: eindtijd na begintijd).";
  return "Opslaan is niet gelukt. Controleer je internetverbinding en probeer het opnieuw.";
}

export async function registratieOpslaan(
  _vorige: FormulierStatus,
  f: FormData,
): Promise<FormulierStatus> {
  const supabase = await ingelogdeSupabase();
  const ingevuld = Object.fromEntries(
    ["datum", "job", "invoer", "begintijd", "eindtijd", "pauze_minuten", "totaal_uren", "medewerker_naam", "prijsitem_id", "aantal", "notitie"].map((v) => [v, tekst(f, v)]),
  );
  const fout = (bericht: string) => ({ fout: bericht, velden: ingevuld });

  const id = tekst(f, "id");
  const projectId = tekst(f, "project_id");
  const soort = tekst(f, "soort") as RegistratieSoort;
  const job = tekst(f, "job") as Job;
  const datum = tekst(f, "datum");

  if (!UUID.test(projectId)) return fout("Dit project bestaat niet.");
  if (!SOORTEN.includes(soort)) return fout("Onbekende soort registratie.");
  if (!JOBS.includes(job)) return fout("Kies een job.");
  if (!DATUM.test(datum)) return fout("Vul een geldige datum in.");

  const basis = { project_id: projectId, datum, soort, job, notitie: tekst(f, "notitie") || null };
  let gegevens: Record<string, unknown>;

  if (soort === "werkuren") {
    // Óf van–tot (begin, eind, pauze), óf alleen een totaal aantal uren.
    let tijden: { begintijd: string | null; eindtijd: string | null; pauze_minuten: number; totaal_minuten: number | null };
    if (tekst(f, "invoer") === "totaal") {
      const totaal = leesTotaalUren(tekst(f, "totaal_uren"));
      if (totaal === null) return fout("Vul het totaal in op hele kwartieren, bijvoorbeeld 6,5 of 6,25 of 16.");
      tijden = { begintijd: null, eindtijd: null, pauze_minuten: 0, totaal_minuten: totaal };
    } else {
      const begin = tekst(f, "begintijd");
      const eind = tekst(f, "eindtijd");
      const pauze = Number(tekst(f, "pauze_minuten") || "0");
      if (!isKwartier(begin) || !isKwartier(eind)) return fout("Kies een begin- en eindtijd.");
      if (!PAUZES.includes(pauze)) return fout("Kies een pauze.");
      if (tijdNaarMinuten(eind) <= tijdNaarMinuten(begin)) return fout("De eindtijd moet na de begintijd liggen.");
      if (tijdNaarMinuten(eind) - tijdNaarMinuten(begin) <= pauze) return fout("De pauze is langer dan de gewerkte tijd.");
      tijden = { begintijd: begin, eindtijd: eind, pauze_minuten: pauze, totaal_minuten: null };
    }

    // Uurtarief vastleggen zoals het nu is: onderhoud → onderhoudstarief, aanleg en meerwerk → aanlegtarief.
    const { data: bedrijf } = await supabase
      .from("bedrijf")
      .select("uurtarief_onderhoud_id, uurtarief_aanleg_id")
      .eq("id", 1)
      .maybeSingle();
    const tariefId = job === "onderhoud" ? bedrijf?.uurtarief_onderhoud_id : bedrijf?.uurtarief_aanleg_id;
    const { data: tarief } = tariefId
      ? await supabase.from("prijsitems").select("id, verkoopprijs, btw").eq("id", tariefId).maybeSingle()
      : { data: null };

    gegevens = {
      ...basis,
      ...tijden,
      medewerker_naam: tekst(f, "medewerker_naam") || null,
      omschrijving: UREN_OMSCHRIJVING[job],
      prijsitem_id: tarief?.id ?? null,
      aantal: null,
      eenheid: "uur",
      prijs: tarief ? centenNaarDecimaal(decimaalNaarCenten(tarief.verkoopprijs) ?? 0) : null,
      btw: tarief?.btw ?? 21,
    };
  } else {
    const prijsitemId = tekst(f, "prijsitem_id");
    const aantal = leesAantal(tekst(f, "aantal"));
    if (!UUID.test(prijsitemId)) return fout(soort === "materieel" ? "Kies materieel." : "Kies een artikel.");
    if (aantal === null || aantal === undefined || aantal === 0) return fout("Vul een geldig aantal in, bijvoorbeeld 2 of 1,5.");

    // Bij wijzigen met hetzelfde artikel de vastgelegde prijs houden; anders de huidige prijs uit de prijslijst.
    let vast: { omschrijving: string; eenheid: string | null; prijs: string; btw: number | null } | null = null;
    if (id) {
      const { data: oud } = await supabase
        .from("registraties")
        .select("prijsitem_id, omschrijving, eenheid, prijs, btw")
        .eq("id", id)
        .maybeSingle();
      if (oud && oud.prijsitem_id === prijsitemId && oud.prijs !== null) {
        vast = { omschrijving: oud.omschrijving, eenheid: oud.eenheid, prijs: String(oud.prijs), btw: oud.btw };
      }
    }
    if (!vast) {
      const { data: artikel } = await supabase
        .from("prijsitems")
        .select("naam, eenheid, verkoopprijs, btw")
        .eq("id", prijsitemId)
        .maybeSingle();
      if (!artikel) return fout("Dit artikel bestaat niet (meer) in de prijslijst.");
      vast = {
        omschrijving: artikel.naam,
        eenheid: artikel.eenheid,
        prijs: centenNaarDecimaal(decimaalNaarCenten(artikel.verkoopprijs) ?? 0),
        btw: artikel.btw,
      };
    }

    gegevens = {
      ...basis,
      begintijd: null,
      eindtijd: null,
      pauze_minuten: 0,
      totaal_minuten: null,
      medewerker_naam: null,
      prijsitem_id: prijsitemId,
      aantal: duizendstenNaarDecimaal(aantal),
      ...vast,
    };
  }

  if (id) {
    if (!UUID.test(id)) return fout("Deze registratie bestaat niet.");
    const { error } = await supabase.from("registraties").update(gegevens).eq("id", id);
    if (error) return fout(vertaalFout(error.message));
  } else {
    const { error } = await supabase.from("registraties").insert(gegevens);
    if (error) return fout(vertaalFout(error.message));
  }

  revalidatePath(`/projecten/${projectId}`);
  revalidatePath(`/projecten/${projectId}/werkbon`);
  redirect(`/projecten/${projectId}/werkbon`);
}

export async function registratieVerwijderen(id: string, projectId: string): Promise<FormulierStatus> {
  if (!UUID.test(id) || !UUID.test(projectId)) return { fout: "Deze registratie bestaat niet." };
  const supabase = await ingelogdeSupabase();
  const { error } = await supabase.from("registraties").delete().eq("id", id);
  if (error) return { fout: vertaalFout(error.message) };
  revalidatePath(`/projecten/${projectId}`);
  revalidatePath(`/projecten/${projectId}/werkbon`);
  redirect(`/projecten/${projectId}/werkbon`);
}
