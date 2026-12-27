import type { Metadata } from "next";
import PaginaKop from "@/components/PaginaKop";
import { vandaagIso } from "@/lib/datum";
import { haalKlantKeuzes } from "../klantkeuzes";
import ProjectFormulier from "../ProjectFormulier";

export const metadata: Metadata = { title: "Nieuw project" };

export default async function NieuwProjectPagina({ searchParams }: PageProps<"/projecten/nieuw">) {
  const { klant } = await searchParams;
  const klantId = typeof klant === "string" ? klant : undefined;
  const klanten = await haalKlantKeuzes();

  const terug = klantId && klanten.some((k) => k.id === klantId)
    ? { href: `/klanten/${klantId}`, label: "Klant" }
    : { href: "/projecten", label: "Projecten" };

  return (
    <div className="flex flex-1 flex-col">
      <PaginaKop titel="Nieuw project" terug={terug} />
      <main className="mx-auto w-full max-w-xl px-5 py-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <ProjectFormulier klanten={klanten} klantId={klantId} vandaag={vandaagIso()} />
      </main>
    </div>
  );
}
