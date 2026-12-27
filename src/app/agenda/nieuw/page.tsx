import type { Metadata } from "next";
import PaginaKop from "@/components/PaginaKop";
import { isIsoDatum, maandagVan, vandaagIso } from "@/lib/datum";
import AfspraakFormulier from "../AfspraakFormulier";
import { haalAgendaKeuzes } from "../keuzes";

export const metadata: Metadata = { title: "Afspraak inplannen" };

export default async function NieuweAfspraakPagina({ searchParams }: PageProps<"/agenda/nieuw">) {
  const { datum, project } = await searchParams;
  const startDatum = isIsoDatum(datum) ? datum : vandaagIso();
  const startProject = typeof project === "string" && /^[0-9a-f-]{36}$/i.test(project) ? project : undefined;
  const { projecten, klanten } = await haalAgendaKeuzes(startProject);

  return (
    <div className="flex flex-1 flex-col">
      <PaginaKop titel="Inplannen" terug={{ href: `/agenda?week=${maandagVan(startDatum)}`, label: "Agenda" }} />
      <main className="mx-auto w-full max-w-xl px-5 py-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <AfspraakFormulier projecten={projecten} klanten={klanten} startDatum={startDatum} startProject={startProject} />
      </main>
    </div>
  );
}
