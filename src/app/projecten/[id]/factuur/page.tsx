import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PaginaKop from "@/components/PaginaKop";
import { vandaagIso } from "@/lib/datum";
import FactuurConcept from "./FactuurConcept";
import { haalConcept } from "./gegevens";

export const metadata: Metadata = { title: "Factuur maken" };

export default async function FactuurMakenPagina({ params }: PageProps<"/projecten/[id]/factuur">) {
  const { id } = await params;
  const concept = await haalConcept(id);
  if (!concept) notFound();

  return (
    <div className="flex flex-1 flex-col">
      <PaginaKop titel="Conceptfactuur" terug={{ href: `/projecten/${concept.project.id}`, label: concept.project.naam }} />
      <main className="mx-auto w-full max-w-2xl px-4 py-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <p className="mb-4 text-sm text-gray-600">
          Voor <strong>{concept.project.klant.naam}</strong> · project {concept.project.projectnummer}.
        </p>
        <FactuurConcept
          projectId={concept.project.id}
          projectNaam={concept.project.naam}
          registraties={concept.registraties}
          offerteDelen={concept.offerteDelen}
          vandaag={vandaagIso()}
          betaaltermijn={concept.betaaltermijn}
        />
      </main>
    </div>
  );
}
