import { naarCsv } from "@/lib/csv";
import { isIsoDatum, toonDatum, weeknummer } from "@/lib/datum";
import { JOB_KORT, kortTijd, type Registratie } from "@/lib/registraties";
import { haalAlles } from "@/lib/supabase/haalAlles";
import { maakSupabaseServerClient } from "@/lib/supabase/server";

// Urenregistratie als CSV voor Excel, van en met de gekozen datums. Alleen voor de eigenaar.

type UrenRij = Pick<Registratie, "datum" | "job" | "begintijd" | "eindtijd" | "pauze_minuten" | "minuten" | "medewerker_naam" | "notitie" | "status"> & {
  project: { naam: string; projectnummer: string; klant: { naam: string } | null } | null;
};

const KOLOMMEN = ["Datum", "Week", "Medewerker", "Uren", "Begin", "Einde", "Pauze (min)", "Soort werk", "Projectnummer", "Project", "Klant", "Notitie", "Gefactureerd"];

export async function GET(request: Request) {
  const supabase = await maakSupabaseServerClient();
  const { data: sessie } = await supabase.auth.getClaims();
  if (!sessie?.claims) return new Response("Niet ingelogd", { status: 401 });
  const { data: isEigenaar } = await supabase.rpc("is_eigenaar");
  if (!isEigenaar) return new Response("Alleen de eigenaar kan uren exporteren", { status: 403 });

  const { searchParams } = new URL(request.url);
  const van = searchParams.get("van");
  const tot = searchParams.get("tot");
  if (!isIsoDatum(van) || !isIsoDatum(tot) || van > tot) {
    return new Response("Kies een geldige begin- en einddatum (de einddatum niet vóór de begindatum).", { status: 400 });
  }

  const { rijen, fout } = await haalAlles<UrenRij>((a, b) =>
    supabase
      .from("registraties")
      .select("datum, job, begintijd, eindtijd, pauze_minuten, minuten, medewerker_naam, notitie, status, project:projecten(naam, projectnummer, klant:klanten(naam))")
      .eq("soort", "werkuren")
      .gte("datum", van)
      .lte("datum", tot)
      .order("datum")
      .order("id")
      .range(a, b),
  );
  if (fout) return new Response("De uren konden niet worden geladen. Probeer het opnieuw.", { status: 500 });

  const csv = naarCsv(
    rijen.map((r) => ({
      Datum: toonDatum(r.datum),
      Week: weeknummer(r.datum),
      Medewerker: r.medewerker_naam ?? "",
      Uren: (r.minuten ?? 0) / 60,
      Begin: kortTijd(r.begintijd),
      Einde: kortTijd(r.eindtijd),
      "Pauze (min)": r.pauze_minuten,
      "Soort werk": JOB_KORT[r.job],
      Projectnummer: r.project?.projectnummer ?? "",
      Project: r.project?.naam ?? "",
      Klant: r.project?.klant?.naam ?? "",
      Notitie: r.notitie ?? "",
      Gefactureerd: r.status === "gefactureerd",
    })),
    KOLOMMEN,
  );
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="uren-${van}-tot-${tot}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
