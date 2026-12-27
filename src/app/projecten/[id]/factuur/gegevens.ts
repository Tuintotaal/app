import "server-only";
import { decimaalNaarCenten } from "@/lib/geld";
import type { OfferteDeel } from "@/lib/facturen";
import { berekenTotalen, naarInvoer, OFFERTE_INHOUD, type TuindeelRij } from "@/lib/offertes";
import { REGISTRATIE_VELDEN, type Registratie } from "@/lib/registraties";
import { maakSupabaseServerClient } from "@/lib/supabase/server";

export type ConceptGegevens = {
  project: { id: string; naam: string; projectnummer: string; soort: "onderhoud" | "aanleg"; klant: { id: string; naam: string } };
  registraties: Registratie[];
  offerteDelen: OfferteDeel[];
  betaaltermijn: number;
};

// Alles voor een conceptfactuur: open registraties en wat er van akkoord-offertes nog te factureren is.
export async function haalConcept(projectId: string): Promise<ConceptGegevens | null> {
  if (!/^[0-9a-f-]{36}$/i.test(projectId)) return null;
  const supabase = await maakSupabaseServerClient();

  const [{ data: project }, { data: registraties }, { data: offertes }, { data: bedrijf }] = await Promise.all([
    supabase.from("projecten").select("id, naam, projectnummer, soort, klant:klanten(id, naam)").eq("id", projectId).maybeSingle(),
    supabase.from("registraties").select(REGISTRATIE_VELDEN).eq("project_id", projectId).eq("status", "open"),
    supabase.from("offertes").select(`id, offertenummer, ${OFFERTE_INHOUD}`).eq("project_id", projectId).eq("status", "akkoord"),
    supabase.from("bedrijf").select("betaaltermijn_dagen").eq("id", 1).maybeSingle(),
  ]);
  if (!project || !(project as { klant: unknown }).klant) return null;
  const p = project as unknown as ConceptGegevens["project"];

  // Wat er per offerte en btw-tarief al is gefactureerd (bijv. een startnota).
  const offerteLijst = (offertes ?? []) as unknown as { id: string; offertenummer: string; tuindelen: TuindeelRij[] }[];
  const gefactureerd = new Map<string, number>();
  if (offerteLijst.length) {
    // Vervallen facturen tellen niet mee.
    const { data: eerder } = await supabase
      .from("factuurregels")
      .select("offerte_id, btw, bedrag, factuur:facturen!inner(status)")
      .in("offerte_id", offerteLijst.map((o) => o.id))
      .neq("factuur.status", "vervallen");
    for (const r of (eerder ?? []) as unknown as { offerte_id: string; btw: number; bedrag: number }[]) {
      const k = `${r.offerte_id}-${r.btw}`;
      gefactureerd.set(k, (gefactureerd.get(k) ?? 0) + (decimaalNaarCenten(r.bedrag) ?? 0));
    }
  }

  const offerteDelen: OfferteDeel[] = offerteLijst.flatMap((o) =>
    berekenTotalen(naarInvoer(o.tuindelen ?? [], new Map())).btw.map((b) => ({
      offerte_id: o.id,
      offertenummer: o.offertenummer,
      projectNaam: p.naam,
      btw: b.tarief,
      totaal: b.grondslag,
      gefactureerd: gefactureerd.get(`${o.id}-${b.tarief}`) ?? 0,
    })),
  );

  return {
    project: p,
    registraties: (registraties ?? []) as Registratie[],
    offerteDelen,
    betaaltermijn: bedrijf?.betaaltermijn_dagen ?? 14,
  };
}
