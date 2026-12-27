import "server-only";
import type { Prijsgroep, Prijsitem } from "@/lib/prijzen";
import type { Job, RegistratieSoort } from "@/lib/registraties";
import { maakSupabaseServerClient } from "@/lib/supabase/server";
import { haalArtikelen, haalGroepen } from "../../../prijzen/haalPrijslijst";

export async function haalProject(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await maakSupabaseServerClient();
  const { data } = await supabase.from("projecten").select("id, naam, soort").eq("id", id).maybeSingle();
  return data as { id: string; naam: string; soort: "onderhoud" | "aanleg" } | null;
}

// Artikelen die bij deze soort registratie passen: materieel → groepen van soort materieel;
// werkuren → uurtarieven (bijv. één per persoon); artikel → alles behalve uren en materieel.
export async function haalKeuzes(soort: RegistratieSoort): Promise<{ groepen: Prijsgroep[]; artikelen: Prijsitem[] }> {
  const [alleGroepen, { artikelen }] = await Promise.all([haalGroepen(), haalArtikelen()]);
  const groepen = alleGroepen.filter((g) =>
    soort === "materieel"
      ? g.soort === "materieel"
      : soort === "werkuren"
        ? g.soort === "uren"
        : g.soort !== "materieel" && g.soort !== "uren",
  );
  const ids = new Set(groepen.map((g) => g.id));
  return { groepen, artikelen: artikelen.filter((a) => ids.has(a.groep_id)) };
}

// Het standaard-uurtarief dat bij deze job hoort (Bedrijf → Uurtarieven werkbon).
export async function haalStandaardTariefId(job: Job): Promise<string | null> {
  const supabase = await maakSupabaseServerClient();
  const { data } = await supabase
    .from("bedrijf")
    .select("uurtarief_onderhoud_id, uurtarief_aanleg_id")
    .eq("id", 1)
    .maybeSingle();
  return (job === "onderhoud" ? data?.uurtarief_onderhoud_id : data?.uurtarief_aanleg_id) ?? null;
}
