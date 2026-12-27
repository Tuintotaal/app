import "server-only";
import { maakSupabaseServerClient } from "@/lib/supabase/server";
import type { KlantKeuze, ProjectKeuze } from "./AfspraakFormulier";

// Lopende projecten (plus eventueel het project van een bestaande afspraak) en alle klanten.
export async function haalAgendaKeuzes(ookProject?: string | null): Promise<{ projecten: ProjectKeuze[]; klanten: KlantKeuze[] }> {
  const supabase = await maakSupabaseServerClient();
  const [{ data: projecten }, { data: klanten }] = await Promise.all([
    supabase.from("projecten").select("id, naam, projectnummer, status, klant:klanten(naam)"),
    supabase.from("klanten").select("id, naam, plaats"),
  ]);

  const nl = (a: string, b: string) => a.localeCompare(b, "nl", { sensitivity: "base" });
  return {
    projecten: ((projecten ?? []) as unknown as { id: string; naam: string; projectnummer: string; status: string; klant: { naam: string } | null }[])
      .filter((p) => p.status === "lopend" || p.id === ookProject)
      .map((p) => ({ id: p.id, naam: p.naam, projectnummer: p.projectnummer, klantNaam: p.klant?.naam ?? "Onbekende klant" }))
      .sort((a, b) => nl(a.klantNaam, b.klantNaam) || nl(a.naam, b.naam)),
    klanten: ((klanten ?? []) as KlantKeuze[]).sort((a, b) => nl(a.naam, b.naam)),
  };
}
