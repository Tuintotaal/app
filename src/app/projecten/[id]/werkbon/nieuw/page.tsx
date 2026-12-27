import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PaginaKop from "@/components/PaginaKop";
import { vandaagIso } from "@/lib/datum";
import { SOORT_LABEL, standaardJob, type RegistratieSoort } from "@/lib/registraties";
import { haalKeuzes, haalProject } from "../gegevens";
import RegistratieFormulier from "../RegistratieFormulier";

export const metadata: Metadata = { title: "Registratie toevoegen" };

export default async function NieuweRegistratiePagina({
  params,
  searchParams,
}: PageProps<"/projecten/[id]/werkbon/nieuw">) {
  const [{ id }, { soort: soortParam }] = await Promise.all([params, searchParams]);
  const soort: RegistratieSoort =
    soortParam === "artikel" || soortParam === "materieel" ? soortParam : "werkuren";

  const [project, keuzes] = await Promise.all([haalProject(id), haalKeuzes(soort)]);
  if (!project) notFound();

  return (
    <div className="flex flex-1 flex-col">
      <PaginaKop titel={`${SOORT_LABEL[soort]} toevoegen`} terug={{ href: `/projecten/${project.id}/werkbon`, label: project.naam }} />
      <main className="mx-auto w-full max-w-xl px-5 py-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <RegistratieFormulier
          projectId={project.id}
          soort={soort}
          standaardJob={standaardJob(project.soort)}
          vandaag={vandaagIso()}
          groepen={keuzes.groepen}
          artikelen={keuzes.artikelen}
        />
      </main>
    </div>
  );
}
