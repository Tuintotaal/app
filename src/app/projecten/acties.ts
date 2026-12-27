"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { maakSupabaseServerClient } from "@/lib/supabase/server";

export type FormulierStatus = {
  fout?: string;
  velden?: Record<string, string>;
};

const UUID = /^[0-9a-f-]{36}$/i;
const VELDEN = [
  "klant_id",
  "naam",
  "soort",
  "adres",
  "postcode",
  "plaats",
  "status",
  "startdatum",
  "notities",
] as const;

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
    return "Je hebt geen rechten om projecten te wijzigen.";
  }
  return "Opslaan is niet gelukt. Controleer je internetverbinding en probeer het opnieuw.";
}

function ververs(projectId?: string | null, klantId?: string | null) {
  revalidatePath("/projecten");
  if (projectId) revalidatePath(`/projecten/${projectId}`);
  if (klantId) revalidatePath(`/klanten/${klantId}`);
}

// Nieuw project toevoegen of bestaand project wijzigen (als er een id is).
export async function projectOpslaan(
  _vorige: FormulierStatus,
  formulier: FormData,
): Promise<FormulierStatus> {
  const supabase = await ingelogdeSupabase();

  const id = lees(formulier, "id");
  const g = Object.fromEntries(VELDEN.map((veld) => [veld, lees(formulier, veld)]));
  const ingevuld = Object.fromEntries(
    VELDEN.map((veld) => [veld, String(formulier.get(veld) ?? "")]),
  );
  const fout = (tekst: string) => ({ fout: tekst, velden: ingevuld });

  if (!g.klant_id || !UUID.test(g.klant_id)) return fout("Kies een klant.");
  if (!g.naam) return fout("Vul een projectnaam in, bijvoorbeeld \"Aanleg achtertuin\".");
  if (g.soort !== "onderhoud" && g.soort !== "aanleg") return fout("Kies onderhoud of aanleg.");
  if (g.startdatum && !/^\d{4}-\d{2}-\d{2}$/.test(g.startdatum)) return fout("De startdatum klopt niet.");

  const gegevens = { ...g, status: g.status === "afgerond" ? "afgerond" : "lopend" };

  let projectId = id;
  if (id) {
    if (!UUID.test(id)) return fout("Dit project bestaat niet.");
    const { error } = await supabase.from("projecten").update(gegevens).eq("id", id);
    if (error) return fout(vertaalFout(error.message));
  } else {
    const { data, error } = await supabase
      .from("projecten")
      .insert(gegevens)
      .select("id")
      .single();
    if (error) return fout(vertaalFout(error.message));
    projectId = data.id;
  }

  ververs(projectId, g.klant_id);
  redirect(`/projecten/${projectId}`);
}

export async function projectVerwijderen(id: string): Promise<FormulierStatus> {
  if (!UUID.test(id)) return { fout: "Dit project bestaat niet." };
  const supabase = await ingelogdeSupabase();

  const { data: project } = await supabase
    .from("projecten")
    .select("klant_id")
    .eq("id", id)
    .maybeSingle();

  // Eerst de foto's uit de opslag halen; de regels in de tabel gaan mee met het project.
  const { data: fotos } = await supabase.from("projectfotos").select("pad").eq("project_id", id);
  if (fotos?.length) {
    const { error } = await supabase.storage.from("projectfotos").remove(fotos.map((f) => f.pad));
    if (error) return { fout: vertaalFout(error.message) };
  }

  const { error } = await supabase.from("projecten").delete().eq("id", id);
  if (error) {
    return {
      fout: error.code === "23503"
        ? "Dit project heeft nog offertes, werkbonnen of facturen en kan niet worden verwijderd."
        : vertaalFout(error.message),
    };
  }

  ververs(null, project?.klant_id);
  redirect("/projecten");
}

export async function favorietZetten(id: string, favoriet: boolean): Promise<FormulierStatus> {
  if (!UUID.test(id)) return { fout: "Dit project bestaat niet." };
  const supabase = await ingelogdeSupabase();

  const { error } = await supabase.from("projecten").update({ favoriet }).eq("id", id);
  if (error) return { fout: vertaalFout(error.message) };

  ververs(id);
  return {};
}

export async function fotoVerwijderen(fotoId: string): Promise<FormulierStatus> {
  if (!UUID.test(fotoId)) return { fout: "Deze foto bestaat niet." };
  const supabase = await ingelogdeSupabase();

  const { data: foto } = await supabase
    .from("projectfotos")
    .select("pad, project_id")
    .eq("id", fotoId)
    .maybeSingle();
  if (!foto) return { fout: "Deze foto bestaat niet." };

  const { error: opslagFout } = await supabase.storage.from("projectfotos").remove([foto.pad]);
  if (opslagFout) return { fout: "Verwijderen is niet gelukt." };

  const { error } = await supabase.from("projectfotos").delete().eq("id", fotoId);
  if (error) return { fout: "Verwijderen is niet gelukt." };

  ververs(foto.project_id);
  return {};
}
