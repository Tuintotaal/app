import type { Metadata } from "next";
import Link from "next/link";
import MenuBalk from "@/components/MenuBalk";
import PaginaKop from "@/components/PaginaKop";
import { vandaagIso } from "@/lib/datum";
import { PROJECT_MET_KLANT, type ProjectMetKlant } from "@/lib/projecten";
import { haalAlles } from "@/lib/supabase/haalAlles";
import { maakSupabaseServerClient } from "@/lib/supabase/server";
import ProjectenLijst from "./ProjectenLijst";

export const metadata: Metadata = { title: "Projecten" };

export default async function ProjectenPagina() {
  const supabase = await maakSupabaseServerClient();
  const [{ data, error }, { data: vandaag }, werkbon] = await Promise.all([
    supabase.from("projecten").select(PROJECT_MET_KLANT).order("projectnummer", { ascending: false }),
    supabase.from("afspraken").select("project_id").eq("datum", vandaagIso()).not("project_id", "is", null),
    haalAlles<{ project_id: string }>((a, b) =>
      supabase.from("registraties").select("project_id").eq("status", "open").order("id").range(a, b),
    ),
  ]);
  const vandaagIds = [...new Set((vandaag ?? []).map((a) => a.project_id as string))];

  const werkbonIds = [...new Set(werkbon.rijen.map((r) => r.project_id))];

  return (
    <div className="flex flex-1 flex-col pb-24">
      <PaginaKop
        titel="Projecten"
        rechts={
          <Link
            href="/projecten/nieuw"
            className="shrink-0 rounded-lg bg-merk-licht px-3 py-2 text-sm font-semibold text-white hover:bg-white hover:text-merk-donker"
          >
            + Nieuw project
          </Link>
        }
      />

      {error || werkbon.fout ? (
        <p role="alert" className="m-5 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          De projecten konden niet worden geladen. Controleer je internetverbinding en probeer het opnieuw.
        </p>
      ) : (
        <ProjectenLijst projecten={(data ?? []) as unknown as ProjectMetKlant[]} vandaagIds={vandaagIds} werkbonIds={werkbonIds} />
      )}

      <MenuBalk />
    </div>
  );
}
