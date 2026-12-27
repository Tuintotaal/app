"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isIsoDatum } from "@/lib/datum";
import { maakSupabaseServerClient } from "@/lib/supabase/server";

export type Resultaat = { fout?: string; gelukt?: boolean };

const UUID = /^[0-9a-f-]{36}$/i;

async function ingelogdeSupabase() {
  const supabase = await maakSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");
  return supabase;
}

function ververs(projectId?: string | null) {
  revalidatePath("/todos");
  revalidatePath("/");
  if (projectId) revalidatePath(`/projecten/${projectId}`);
}

function vertaalFout(bericht: string): string {
  return bericht.includes("row-level security")
    ? "Je hebt geen rechten om to do's te wijzigen."
    : "Opslaan is niet gelukt. Controleer je internetverbinding en probeer het opnieuw.";
}

export async function todoToevoegen(_vorige: Resultaat, f: FormData): Promise<Resultaat> {
  const supabase = await ingelogdeSupabase();
  const tekst = String(f.get("tekst") ?? "").trim();
  const projectId = String(f.get("project_id") ?? "").trim();
  const datum = String(f.get("datum") ?? "").trim();

  if (!tekst) return { fout: "Typ wat er moet gebeuren." };
  if (projectId && !UUID.test(projectId)) return { fout: "Kies een geldig project." };
  if (datum && !isIsoDatum(datum)) return { fout: "De datum klopt niet." };

  const { error } = await supabase.from("todos").insert({ tekst, project_id: projectId || null, datum: datum || null });
  if (error) return { fout: vertaalFout(error.message) };
  ververs(projectId);
  return { gelukt: true };
}

export async function todoAfvinken(id: string, klaar: boolean): Promise<Resultaat> {
  if (!UUID.test(id)) return { fout: "Deze taak bestaat niet." };
  const supabase = await ingelogdeSupabase();
  const { data, error } = await supabase
    .from("todos")
    .update({ klaar, klaar_op: klaar ? new Date().toISOString() : null })
    .eq("id", id)
    .select("project_id")
    .maybeSingle();
  if (error) return { fout: vertaalFout(error.message) };
  ververs(data?.project_id);
  return {};
}

export async function todoWijzigen(id: string, gegevens: { tekst: string; datum: string; projectId: string }): Promise<Resultaat> {
  if (!UUID.test(id)) return { fout: "Deze taak bestaat niet." };
  const tekst = gegevens.tekst.trim();
  if (!tekst) return { fout: "Typ wat er moet gebeuren." };
  if (gegevens.datum && !isIsoDatum(gegevens.datum)) return { fout: "De datum klopt niet." };
  if (gegevens.projectId && !UUID.test(gegevens.projectId)) return { fout: "Kies een geldig project." };

  const supabase = await ingelogdeSupabase();
  const { data: oud } = await supabase.from("todos").select("project_id").eq("id", id).maybeSingle();
  const { error } = await supabase
    .from("todos")
    .update({ tekst, datum: gegevens.datum || null, project_id: gegevens.projectId || null })
    .eq("id", id);
  if (error) return { fout: vertaalFout(error.message) };
  ververs(oud?.project_id);
  ververs(gegevens.projectId);
  return { gelukt: true };
}

export async function todoVerwijderen(id: string): Promise<Resultaat> {
  if (!UUID.test(id)) return { fout: "Deze taak bestaat niet." };
  const supabase = await ingelogdeSupabase();
  const { data } = await supabase.from("todos").select("project_id").eq("id", id).maybeSingle();
  const { error } = await supabase.from("todos").delete().eq("id", id);
  if (error) return { fout: vertaalFout(error.message) };
  ververs(data?.project_id);
  return {};
}
