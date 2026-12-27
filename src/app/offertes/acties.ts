"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { plusDagen, vandaagIso } from "@/lib/datum";
import {
  centenNaarDecimaal,
  duizendstenNaarDecimaal,
  leesAantal,
  leesBedragMetMin,
} from "@/lib/geld";
import {
  OFFERTE_INHOUD,
  type KopInvoer,
  type OfferteStatus,
  type TuindeelInvoer,
  type TuindeelRij,
} from "@/lib/offertes";
import { BTW_TARIEVEN, EENHEDEN } from "@/lib/prijzen";
import { maakSupabaseServerClient } from "@/lib/supabase/server";

export type Resultaat = { fout?: string; gelukt?: string };

const UUID = /^[0-9a-f-]{36}$/i;
const DATUM = /^\d{4}-\d{2}-\d{2}$/;
const STATUSSEN: OfferteStatus[] = ["concept", "verstuurd", "akkoord", "afgewezen"];

async function ingelogdeSupabase() {
  const supabase = await maakSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");
  return supabase;
}

function vertaalFout(bericht: string): string {
  if (bericht.includes("row-level security")) return "Je hebt geen rechten om offertes te wijzigen.";
  if (bericht.includes("niet meer in concept")) return "Deze offerte is niet meer in concept en kan niet worden gewijzigd.";
  return "Opslaan is niet gelukt. Controleer je internetverbinding en probeer het opnieuw.";
}

async function ververs(offerteId: string) {
  const supabase = await maakSupabaseServerClient();
  const { data } = await supabase
    .from("offertes")
    .select("project_id, project:projecten(klant_id)")
    .eq("id", offerteId)
    .maybeSingle();
  revalidatePath(`/offertes/${offerteId}`);
  if (data) {
    revalidatePath(`/projecten/${data.project_id}`);
    const klantId = (data.project as unknown as { klant_id: string } | null)?.klant_id;
    if (klantId) revalidatePath(`/klanten/${klantId}`);
  }
}

// ---------- Nieuwe offerte ----------

async function nieuweOfferte(projectId: string): Promise<string | null> {
  const supabase = await ingelogdeSupabase();
  const { data: bedrijf } = await supabase
    .from("bedrijf")
    .select("offerte_geldig_dagen, offerte_inleiding, offerte_afsluiting")
    .eq("id", 1)
    .maybeSingle();

  const datum = vandaagIso();
  const { data, error } = await supabase
    .from("offertes")
    .insert({
      project_id: projectId,
      datum,
      geldig_tot: plusDagen(datum, bedrijf?.offerte_geldig_dagen ?? 30),
      inleiding: bedrijf?.offerte_inleiding ?? null,
      afsluiting: bedrijf?.offerte_afsluiting ?? null,
    })
    .select("id")
    .single();
  return error ? null : data.id;
}

export async function offerteMaken(projectId: string): Promise<Resultaat> {
  if (!UUID.test(projectId)) return { fout: "Dit project bestaat niet." };
  const id = await nieuweOfferte(projectId);
  if (!id) return { fout: "De offerte kon niet worden aangemaakt. Probeer het opnieuw." };
  revalidatePath(`/projecten/${projectId}`);
  redirect(`/offertes/${id}`);
}

// ---------- Opslaan ----------

type RegelVoorDatabase = {
  prijsitem_id: string | null;
  omschrijving: string;
  aantal: string;
  eenheid: string;
  prijs: string;
  btw: number;
  tonen: boolean;
  soort: "regel" | "tekst";
};

export async function offerteOpslaan(
  offerteId: string,
  kop: KopInvoer,
  tuindelen: TuindeelInvoer[],
): Promise<Resultaat> {
  if (!UUID.test(offerteId)) return { fout: "Deze offerte bestaat niet." };
  const supabase = await ingelogdeSupabase();

  if (!DATUM.test(kop.datum)) return { fout: "Vul een geldige offertedatum in." };
  if (kop.geldig_tot && !DATUM.test(kop.geldig_tot)) return { fout: "De datum 'geldig tot' klopt niet." };

  // Alles controleren en omzetten voordat er iets wordt opgeslagen.
  const nieuweArtikelen: { regel: RegelVoorDatabase; groep: string }[] = [];
  const inhoud = [];
  for (const [ti, td] of tuindelen.entries()) {
    const tdNaam = td.naam.trim() || `Tuindeel ${ti + 1}`;
    const onderdelen = [];
    for (const [oi, od] of td.onderdelen.entries()) {
      const odNaam = od.naam.trim() || `Onderdeel ${oi + 1}`;
      const regels: RegelVoorDatabase[] = [];
      for (const [ri, r] of od.regels.entries()) {
        const waar = `${tdNaam} › ${odNaam}, regel ${ri + 1}`;
        if (r.soort === "tekst") {
          // Tekstregel: alleen uitleg, geen aantal of prijs.
          if (!r.omschrijving.trim()) return { fout: `${waar}: vul de tekst in.` };
          regels.push({
            prijsitem_id: null,
            omschrijving: r.omschrijving.trim(),
            aantal: "0",
            eenheid: "",
            prijs: "0",
            btw: 21,
            tonen: r.tonen,
            soort: "tekst",
          });
          continue;
        }
        const aantal = leesAantal(r.aantal);
        const prijs = leesBedragMetMin(r.prijs);
        if (!r.omschrijving.trim()) return { fout: `${waar}: vul een omschrijving in.` };
        if (aantal === null || aantal === undefined) return { fout: `${waar}: het aantal klopt niet.` };
        if (prijs === null || prijs === undefined) return { fout: `${waar}: de prijs klopt niet.` };
        if (!r.eenheid.trim()) return { fout: `${waar}: vul een eenheid in.` };
        if (!(BTW_TARIEVEN as readonly number[]).includes(r.btw)) return { fout: `${waar}: kies een btw-tarief.` };

        const regel: RegelVoorDatabase = {
          prijsitem_id: r.prijsitem_id && UUID.test(r.prijsitem_id) ? r.prijsitem_id : null,
          omschrijving: r.omschrijving.trim(),
          aantal: duizendstenNaarDecimaal(aantal),
          eenheid: r.eenheid.trim(),
          prijs: centenNaarDecimaal(prijs),
          btw: r.btw,
          tonen: r.tonen,
          soort: "regel",
        };
        if (!regel.prijsitem_id && r.naarPrijslijstGroep) {
          if (!UUID.test(r.naarPrijslijstGroep)) return { fout: `${waar}: kies een groep voor de prijslijst.` };
          if (!(EENHEDEN as readonly string[]).includes(regel.eenheid)) {
            return { fout: `${waar}: voor de prijslijst moet de eenheid een van deze zijn: ${EENHEDEN.join(", ")}.` };
          }
          if (prijs < 0) return { fout: `${waar}: een negatieve prijs kan niet in de prijslijst.` };
          nieuweArtikelen.push({ regel, groep: r.naarPrijslijstGroep });
        }
        regels.push(regel);
      }
      onderdelen.push({ naam: odNaam, regels });
    }
    inhoud.push({ naam: tdNaam, onderdelen });
  }

  // Handmatige regels die naar de prijslijst moeten: eerst als artikel aanmaken.
  for (const { regel, groep } of nieuweArtikelen) {
    const { data, error } = await supabase
      .from("prijsitems")
      .insert({
        groep_id: groep,
        naam: regel.omschrijving,
        eenheid: regel.eenheid,
        verkoopprijs: regel.prijs,
        btw: regel.btw,
      })
      .select("id")
      .single();
    if (error) return { fout: `"${regel.omschrijving}" kon niet aan de prijslijst worden toegevoegd.` };
    regel.prijsitem_id = data.id;
  }

  const { error } = await supabase.rpc("offerte_opslaan", {
    p_offerte_id: offerteId,
    p_kop: kop,
    p_tuindelen: inhoud,
  });
  if (error) return { fout: vertaalFout(error.message) };

  await ververs(offerteId);
  if (nieuweArtikelen.length) revalidatePath("/prijzen");
  return {
    gelukt: nieuweArtikelen.length
      ? `Opgeslagen. ${nieuweArtikelen.length} regel(s) toegevoegd aan de prijslijst.`
      : "Opgeslagen.",
  };
}

// ---------- Status ----------

export async function offerteStatusZetten(offerteId: string, status: OfferteStatus): Promise<Resultaat> {
  if (!UUID.test(offerteId) || !STATUSSEN.includes(status)) return { fout: "Ongeldige status." };
  const supabase = await ingelogdeSupabase();
  const { error } = await supabase.from("offertes").update({ status }).eq("id", offerteId);
  if (error) return { fout: vertaalFout(error.message) };
  await ververs(offerteId);
  return {};
}

// ---------- Nieuwe versie (kopie als concept) ----------

export async function offerteKopieren(offerteId: string): Promise<Resultaat> {
  if (!UUID.test(offerteId)) return { fout: "Deze offerte bestaat niet." };
  const supabase = await ingelogdeSupabase();

  const { data: bron } = await supabase
    .from("offertes")
    .select(`project_id, inleiding, afsluiting, ${OFFERTE_INHOUD}`)
    .eq("id", offerteId)
    .maybeSingle();
  if (!bron) return { fout: "Deze offerte bestaat niet." };

  const nieuwId = await nieuweOfferte(bron.project_id);
  if (!nieuwId) return { fout: "De kopie kon niet worden gemaakt. Probeer het opnieuw." };

  const { data: nieuw } = await supabase.from("offertes").select("datum, geldig_tot").eq("id", nieuwId).single();
  const tuindelen = [...((bron.tuindelen ?? []) as TuindeelRij[])]
    .sort((a, b) => a.volgorde - b.volgorde)
    .map((td) => ({
      naam: td.naam,
      onderdelen: [...td.onderdelen]
        .sort((a, b) => a.volgorde - b.volgorde)
        .map((od) => ({
          naam: od.naam,
          regels: [...od.regels]
            .sort((a, b) => a.volgorde - b.volgorde)
            .map(({ prijsitem_id, omschrijving, aantal, eenheid, prijs, btw, tonen, soort }) => ({
              prijsitem_id,
              omschrijving,
              aantal: String(aantal),
              eenheid,
              prijs: String(prijs),
              btw,
              tonen: tonen ?? true,
              soort: soort ?? "regel",
            })),
        })),
    }));

  const { error } = await supabase.rpc("offerte_opslaan", {
    p_offerte_id: nieuwId,
    p_kop: {
      datum: nieuw?.datum,
      geldig_tot: nieuw?.geldig_tot ?? "",
      inleiding: bron.inleiding ?? "",
      afsluiting: bron.afsluiting ?? "",
    },
    p_tuindelen: tuindelen,
  });
  if (error) return { fout: vertaalFout(error.message) };

  revalidatePath(`/projecten/${bron.project_id}`);
  redirect(`/offertes/${nieuwId}`);
}

// ---------- Verwijderen ----------

export async function offerteVerwijderen(offerteId: string): Promise<Resultaat> {
  if (!UUID.test(offerteId)) return { fout: "Deze offerte bestaat niet." };
  const supabase = await ingelogdeSupabase();

  const { data } = await supabase.from("offertes").select("project_id").eq("id", offerteId).maybeSingle();
  const { error } = await supabase.from("offertes").delete().eq("id", offerteId);
  if (error) {
    return {
      fout: error.code === "23503"
        ? "Deze offerte wordt al gebruikt (bijvoorbeeld in een factuur) en kan niet worden verwijderd."
        : vertaalFout(error.message),
    };
  }

  if (data) {
    revalidatePath(`/projecten/${data.project_id}`);
    redirect(`/projecten/${data.project_id}`);
  }
  redirect("/projecten");
}
