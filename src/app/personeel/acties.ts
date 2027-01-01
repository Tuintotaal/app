"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isIsoDatum } from "@/lib/datum";
import { berekenVerlof, leesVerlofUren, VERLOF_STATUS, type VerlofStatus } from "@/lib/verlof";
import { maakSupabaseServerClient } from "@/lib/supabase/server";

export type Resultaat = { fout?: string };

const UUID = /^[0-9a-f-]{36}$/i;

async function ingelogdeSupabase() {
  const supabase = await maakSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");
  return supabase;
}

function klaar(error: { code?: string; message: string } | null): Resultaat {
  if (error) {
    if (error.message.includes("row-level security")) return { fout: "Je hebt geen rechten om personeel te wijzigen." };
    if (error.code === "23505") return { fout: "Deze medewerker staat er al in." };
    return { fout: "Opslaan is niet gelukt. Controleer je internetverbinding en probeer het opnieuw." };
  }
  revalidatePath("/personeel");
  return {};
}

export async function medewerkerToevoegen(naam: string): Promise<Resultaat> {
  const supabase = await ingelogdeSupabase();
  const schoon = naam.trim().slice(0, 100);
  if (!schoon) return { fout: "Vul een naam in." };
  const { error } = await supabase.from("medewerkers").insert({ naam: schoon });
  return klaar(error);
}

export async function rechtenOpslaan(medewerkerId: string, jaar: number, vakantie: string, atv: string): Promise<Resultaat> {
  const supabase = await ingelogdeSupabase();
  if (!UUID.test(medewerkerId) || !Number.isInteger(jaar) || jaar < 2000 || jaar > 2100) return { fout: "Deze medewerker bestaat niet." };
  const vakantieMinuten = leesVerlofUren(vakantie || "0");
  const atvMinuten = leesVerlofUren(atv || "0");
  if (vakantieMinuten === null || atvMinuten === null) return { fout: "Vul uren in op hele kwartieren, bijvoorbeeld 200 of 7,5." };
  const { error } = await supabase
    .from("verlofrechten")
    .upsert({ medewerker_id: medewerkerId, jaar, vakantie_minuten: vakantieMinuten, atv_minuten: atvMinuten }, { onConflict: "medewerker_id,jaar" });
  return klaar(error);
}

export type VerlofInvoer = {
  medewerkerId: string;
  soort: string;
  van: string;
  tot: string;
  urenPerDag: string;
  feestdagen: number;
  goedgekeurd: boolean;
  notitie: string;
};

export async function verlofToevoegen(v: VerlofInvoer): Promise<Resultaat> {
  const supabase = await ingelogdeSupabase();
  if (!UUID.test(v.medewerkerId)) return { fout: "Deze medewerker bestaat niet." };
  if (v.soort !== "vakantie" && v.soort !== "atv") return { fout: "Kies vakantie of ATV." };
  if (!isIsoDatum(v.van) || !isIsoDatum(v.tot)) return { fout: "Vul een geldige begin- en einddatum in." };
  if (v.tot < v.van) return { fout: "De einddatum ligt vóór de begindatum." };
  if (v.van.slice(0, 4) !== v.tot.slice(0, 4)) return { fout: "Dit verlof loopt over de jaarwisseling. Voer het per jaar apart in, zodat het van het juiste jaar af gaat." };
  const verlof = berekenVerlof(v.van, v.tot, v.urenPerDag, v.feestdagen);
  if (verlof.fout !== null) return { fout: verlof.fout };
  const { error } = await supabase.from("verlof").insert({
    medewerker_id: v.medewerkerId,
    soort: v.soort,
    van: v.van,
    tot: v.tot,
    minuten: verlof.minuten,
    status: v.goedgekeurd ? "goedgekeurd" : "aangevraagd",
    notitie: v.notitie.trim() || null,
  });
  return klaar(error);
}

export async function verlofStatusZetten(id: string, status: VerlofStatus): Promise<Resultaat> {
  const supabase = await ingelogdeSupabase();
  if (!UUID.test(id) || !Object.hasOwn(VERLOF_STATUS, status)) return { fout: "Dit verlof bestaat niet." };
  const { error } = await supabase.from("verlof").update({ status }).eq("id", id);
  return klaar(error);
}

export async function verlofVerwijderen(id: string): Promise<Resultaat> {
  const supabase = await ingelogdeSupabase();
  if (!UUID.test(id)) return { fout: "Dit verlof bestaat niet." };
  const { error } = await supabase.from("verlof").delete().eq("id", id);
  return klaar(error);
}
