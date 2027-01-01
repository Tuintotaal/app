"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isIsoDatum, plusDagen } from "@/lib/datum";
import {
  controleerOfferteRestant,
  regelsUitInvoer,
  regelsUitWerkbon,
  regelVoorOfferte,
  resterend,
  sorteerOpBlok,
  type Betaalconditie,
  type FactuurRegel,
  type LosseRegelInvoer,
  type OfferteDeel,
} from "@/lib/facturen";
import { centenNaarDecimaal, duizendstenNaarDecimaal, leesBedrag } from "@/lib/geld";
import { maakSupabaseServerClient } from "@/lib/supabase/server";
import { haalConcept } from "../projecten/[id]/factuur/gegevens";

export type Resultaat = { fout?: string };

async function ingelogdeSupabase() {
  const supabase = await maakSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");
  return supabase;
}

function naarDatabase(regels: FactuurRegel[]) {
  return regels.map((r) => ({
    blok: r.blok ?? "",
    omschrijving: r.omschrijving,
    aantal: duizendstenNaarDecimaal(r.aantal),
    eenheid: r.eenheid ?? "",
    prijs: centenNaarDecimaal(r.prijs),
    btw: r.btw,
    offerte_id: r.offerte_id ?? "",
  }));
}

const leesConditie = (c: unknown): Betaalconditie => (c === "voor_aanvang" ? "voor_aanvang" : "termijn");

function vertaalFout(bericht: string): string {
  if (bericht.includes("intussen gewijzigd")) return "Een deel van de werkbon is intussen gewijzigd of al gefactureerd. Laad de pagina opnieuw.";
  if (bericht.includes("rechten")) return "Je hebt geen rechten om facturen te maken.";
  return "De factuur kon niet worden opgeslagen. Controleer je internetverbinding en probeer het opnieuw.";
}

export type WerkbonFactuurInvoer = {
  datum: string;
  betreft: string;
  betaalconditie: Betaalconditie;
  registratieIds: string[]; // op de factuur (onderhoud/meerwerk) én af te sluiten (aanleg)
  offerteBedragen: { offerte_id: string; btw: number; bedrag: string }[];
};

// Factuur maken van de werkbon (en eventueel het offertebedrag). De server rekent alles opnieuw uit.
export async function factuurUitWerkbon(projectId: string, invoer: WerkbonFactuurInvoer): Promise<Resultaat> {
  const supabase = await ingelogdeSupabase();
  const concept = await haalConcept(projectId);
  if (!concept) return { fout: "Dit project bestaat niet of heeft geen klant." };
  if (!isIsoDatum(invoer.datum)) return { fout: "Vul een geldige factuurdatum in." };

  const gekozen = new Set(invoer.registratieIds);
  const registraties = concept.registraties.filter((r) => gekozen.has(r.id));
  if (registraties.length !== gekozen.size) return { fout: "Een deel van de werkbon is intussen gewijzigd. Laad de pagina opnieuw." };

  const werkbon = regelsUitWerkbon(registraties);
  if (werkbon.fout) return { fout: werkbon.fout };

  const offerteRegels: FactuurRegel[] = [];
  for (const ob of invoer.offerteBedragen) {
    const bedrag = leesBedrag(ob.bedrag);
    if (bedrag === null || bedrag === 0) continue;
    const deel = concept.offerteDelen.find((d) => d.offerte_id === ob.offerte_id && d.btw === ob.btw);
    if (!deel) return { fout: "Een offerte is intussen gewijzigd. Laad de pagina opnieuw." };
    if (bedrag === undefined) return { fout: `Het bedrag bij offerte ${deel.offertenummer} klopt niet.` };
    if (bedrag > resterend(deel)) return { fout: `Bij offerte ${deel.offertenummer} (${deel.btw}% btw) is nog maar ${centenNaarDecimaal(resterend(deel)).replace(".", ",")} te factureren.` };
    const tarieven = concept.offerteDelen.filter((d) => d.offerte_id === deel.offerte_id).length;
    offerteRegels.push(regelVoorOfferte(deel, bedrag, tarieven > 1));
  }

  const regels = sorteerOpBlok([...offerteRegels, ...werkbon.regels]);
  if (regels.length === 0) return { fout: "Er staat niets op deze factuur. Kies registraties of een offertebedrag." };

  const { data: id, error } = await supabase.rpc("factuur_opslaan", {
    p_kop: {
      klant_id: concept.project.klant.id,
      project_id: concept.project.id,
      datum: invoer.datum,
      vervaldatum: plusDagen(invoer.datum, concept.betaaltermijn),
      betreft: invoer.betreft.trim() || concept.project.naam,
      betaalconditie: leesConditie(invoer.betaalconditie),
    },
    p_regels: naarDatabase(regels),
    p_registratie_ids: [...gekozen],
  });
  if (error) return { fout: vertaalFout(error.message) };

  revalidatePath(`/projecten/${projectId}`);
  revalidatePath(`/projecten/${projectId}/werkbon`);
  revalidatePath(`/klanten/${concept.project.klant.id}`);
  revalidatePath("/facturen");
  redirect(`/facturen/${id}`);
}

export type LosseFactuurInvoer = {
  projectId: string | null;
  klantId: string | null;
  datum: string;
  betreft: string;
  betaalconditie: Betaalconditie;
  inclBtw: boolean;
  regels: LosseRegelInvoer[];
};

// Losse factuur (bijv. startnota of termijn), met of zonder project.
export async function losseFactuurOpslaan(invoer: LosseFactuurInvoer): Promise<Resultaat> {
  const supabase = await ingelogdeSupabase();
  if (!isIsoDatum(invoer.datum)) return { fout: "Vul een geldige factuurdatum in." };

  let klantId: string;
  let projectId: string | null = null;
  let betaaltermijn: number;
  let offerteDelen: OfferteDeel[] = [];

  if (invoer.projectId) {
    const concept = await haalConcept(invoer.projectId);
    if (!concept) return { fout: "Dit project bestaat niet of heeft geen klant." };
    klantId = concept.project.klant.id;
    projectId = concept.project.id;
    betaaltermijn = concept.betaaltermijn;
    offerteDelen = concept.offerteDelen;
  } else {
    if (!invoer.klantId || !/^[0-9a-f-]{36}$/i.test(invoer.klantId)) return { fout: "Kies een klant." };
    const [{ data: klant }, { data: bedrijf }] = await Promise.all([
      supabase.from("klanten").select("id").eq("id", invoer.klantId).maybeSingle(),
      supabase.from("bedrijf").select("betaaltermijn_dagen").eq("id", 1).maybeSingle(),
    ]);
    if (!klant) return { fout: "Deze klant bestaat niet." };
    klantId = klant.id;
    betaaltermijn = bedrijf?.betaaltermijn_dagen ?? 14;
  }

  const { regels, fout } = regelsUitInvoer(invoer.regels, invoer.inclBtw);
  if (fout) return { fout };
  if (regels.length === 0) return { fout: "Voeg minstens één regel toe." };
  const restantFout = controleerOfferteRestant(regels, offerteDelen);
  if (restantFout) return { fout: restantFout };

  const { data: id, error } = await supabase.rpc("factuur_opslaan", {
    p_kop: {
      klant_id: klantId,
      project_id: projectId ?? "",
      datum: invoer.datum,
      vervaldatum: plusDagen(invoer.datum, betaaltermijn),
      betreft: invoer.betreft.trim(),
      betaalconditie: leesConditie(invoer.betaalconditie),
    },
    p_regels: naarDatabase(regels),
    p_registratie_ids: [],
  });
  if (error) return { fout: vertaalFout(error.message) };

  if (projectId) revalidatePath(`/projecten/${projectId}`);
  revalidatePath(`/klanten/${klantId}`);
  revalidatePath("/facturen");
  redirect(`/facturen/${id}`);
}

// Laatst gemaakte, nog niet betaalde factuur verwijderen; het nummer komt vrij en de werkbon krijgt de registraties terug.
export async function factuurVerwijderen(id: string): Promise<Resultaat> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { fout: "Deze factuur bestaat niet." };
  const supabase = await ingelogdeSupabase();
  const { data: klant } = await supabase.from("facturen").select("klant_id").eq("id", id).maybeSingle();
  const { data: projectId, error } = await supabase.rpc("factuur_verwijderen", { p_factuur_id: id });
  if (error) {
    if (error.message.includes("laatst gemaakte")) return { fout: "Alleen de laatst gemaakte factuur kan worden verwijderd; anders ontstaat er een gat in je factuurnummers." };
    if (error.message.includes("betaalde")) return { fout: "Een betaalde factuur kan niet worden verwijderd." };
    return { fout: "Verwijderen is niet gelukt. Probeer het opnieuw." };
  }

  revalidatePath("/facturen");
  if (klant?.klant_id) revalidatePath(`/klanten/${klant.klant_id}`);
  if (projectId) {
    revalidatePath(`/projecten/${projectId}`);
    revalidatePath(`/projecten/${projectId}/werkbon`);
    redirect(`/projecten/${projectId}`);
  }
  redirect("/facturen");
}

// Oudere, nog niet verstuurde factuur laten vervallen: nummer blijft gebruikt, werkbon krijgt de registraties terug.
export async function factuurVervallen(id: string): Promise<Resultaat> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { fout: "Deze factuur bestaat niet." };
  const supabase = await ingelogdeSupabase();
  const { data: klant } = await supabase.from("facturen").select("klant_id").eq("id", id).maybeSingle();
  const { data: projectId, error } = await supabase.rpc("factuur_vervallen", { p_factuur_id: id });
  if (error) {
    return { fout: error.message.includes("openstaande") ? "Alleen een openstaande factuur kan vervallen." : "Het is niet gelukt. Probeer het opnieuw." };
  }

  revalidatePath(`/facturen/${id}`);
  revalidatePath("/facturen");
  if (klant?.klant_id) revalidatePath(`/klanten/${klant.klant_id}`);
  if (projectId) {
    revalidatePath(`/projecten/${projectId}`);
    revalidatePath(`/projecten/${projectId}/werkbon`);
  }
  return {};
}

// Creditfactuur maken voor (een deel van) een factuur.
export async function factuurCrediteren(
  factuurId: string,
  invoer: { regelIds: string[]; datum: string; registratiesTerug: boolean },
): Promise<Resultaat> {
  if (!/^[0-9a-f-]{36}$/i.test(factuurId)) return { fout: "Deze factuur bestaat niet." };
  if (!isIsoDatum(invoer.datum)) return { fout: "Vul een geldige datum in." };
  if (invoer.regelIds.length === 0 || invoer.regelIds.some((id) => !/^[0-9a-f-]{36}$/i.test(id))) {
    return { fout: "Kies minstens één regel om te crediteren." };
  }
  const supabase = await ingelogdeSupabase();

  const [{ data: origineel }, { data: bedrijf }] = await Promise.all([
    supabase.from("facturen").select("klant_id, project_id").eq("id", factuurId).maybeSingle(),
    supabase.from("bedrijf").select("betaaltermijn_dagen").eq("id", 1).maybeSingle(),
  ]);
  if (!origineel) return { fout: "Deze factuur bestaat niet." };

  const { data: creditId, error } = await supabase.rpc("factuur_crediteren", {
    p_factuur_id: factuurId,
    p_regel_ids: invoer.regelIds,
    p_datum: invoer.datum,
    p_vervaldatum: plusDagen(invoer.datum, bedrijf?.betaaltermijn_dagen ?? 14),
    p_registraties_terug: invoer.registratiesTerug,
  });
  if (error) {
    const m = error.message;
    return {
      fout: m.includes("al een creditfactuur")
        ? "Voor deze factuur bestaat al een creditfactuur."
        : m.includes("niet (meer)")
          ? "Deze factuur kan niet (meer) worden gecrediteerd."
          : "De creditfactuur kon niet worden gemaakt. Probeer het opnieuw.",
    };
  }

  revalidatePath("/facturen");
  revalidatePath(`/facturen/${factuurId}`);
  revalidatePath(`/klanten/${origineel.klant_id}`);
  if (origineel.project_id) {
    revalidatePath(`/projecten/${origineel.project_id}`);
    revalidatePath(`/projecten/${origineel.project_id}/werkbon`);
  }
  redirect(`/facturen/${creditId}`);
}

// Laatst gemaakte, nog niet verstuurde creditfactuur verwijderen; alles gaat terug zoals het was.
export async function creditfactuurVerwijderen(id: string): Promise<Resultaat> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { fout: "Deze creditfactuur bestaat niet." };
  const supabase = await ingelogdeSupabase();
  const { data: credit } = await supabase.from("facturen").select("klant_id, project_id").eq("id", id).maybeSingle();
  const { data: origineelId, error } = await supabase.rpc("creditfactuur_verwijderen", { p_credit_id: id });
  if (error) {
    const m = error.message;
    return {
      fout: m.includes("terugbetaald")
        ? "Deze creditfactuur is al als terugbetaald gemarkeerd en kan niet worden verwijderd."
        : m.includes("laatst gemaakte")
          ? "Alleen de laatst gemaakte (credit)factuur kan worden verwijderd; anders ontstaat er een gat in je nummers."
          : m.includes("opnieuw gefactureerd")
            ? "De registraties van de oorspronkelijke factuur zijn intussen opnieuw gefactureerd of gewijzigd. Verwijderen zou dubbel factureren opleveren."
            : m.includes("voordat verwijderen mogelijk")
              ? "Deze creditfactuur is gemaakt voordat verwijderen mogelijk was en kan niet worden verwijderd."
              : "Verwijderen is niet gelukt. Probeer het opnieuw.",
    };
  }

  revalidatePath("/facturen");
  revalidatePath(`/facturen/${origineelId}`);
  if (credit?.klant_id) revalidatePath(`/klanten/${credit.klant_id}`);
  if (credit?.project_id) {
    revalidatePath(`/projecten/${credit.project_id}`);
    revalidatePath(`/projecten/${credit.project_id}/werkbon`);
  }
  redirect(`/facturen/${origineelId}`);
}

export async function factuurBetaaldZetten(id: string, betaald: boolean, datum?: string): Promise<Resultaat> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { fout: "Deze factuur bestaat niet." };
  const supabase = await ingelogdeSupabase();
  const { error } = await supabase
    .from("facturen")
    .update({ status: betaald ? "betaald" : "open", betaald_op: betaald ? (isIsoDatum(datum) ? datum : null) : null })
    .eq("id", id);
  if (error) return { fout: "De betaalstatus kon niet worden opgeslagen." };
  revalidatePath(`/facturen/${id}`);
  revalidatePath("/facturen");
  return {};
}
