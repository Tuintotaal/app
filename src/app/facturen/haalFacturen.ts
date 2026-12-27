import "server-only";
import { factuurTotalen, uitDatabase, type FactuurregelRij } from "@/lib/facturen";
import { maakSupabaseServerClient } from "@/lib/supabase/server";
import type { FactuurKort } from "./FacturenLijst";

// Facturen met totaal incl. btw, nieuwste eerst. Optioneel alleen van één klant of project.
export async function haalFacturen(filter: { klantId?: string; projectId?: string } = {}): Promise<FactuurKort[]> {
  const supabase = await maakSupabaseServerClient();
  let query = supabase
    .from("facturen")
    .select("id, factuurnummer, datum, vervaldatum, status, credit_van, klant:klanten(naam), regels:factuurregels(id, volgorde, blok, omschrijving, aantal, eenheid, prijs, btw, offerte_id)")
    .order("factuurnummer", { ascending: false });
  if (filter.klantId) query = query.eq("klant_id", filter.klantId);
  if (filter.projectId) query = query.eq("project_id", filter.projectId);
  const { data } = await query;

  return ((data ?? []) as unknown as (Omit<FactuurKort, "klantNaam" | "totaalIncl"> & { klant: { naam: string } | null; regels: FactuurregelRij[] })[]).map(
    ({ klant, regels, ...f }) => ({ ...f, klantNaam: klant?.naam, totaalIncl: factuurTotalen(uitDatabase(regels)).incl }),
  );
}
