import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PaginaKop from "@/components/PaginaKop";
import { vandaagIso } from "@/lib/datum";
import { maakSupabaseServerClient } from "@/lib/supabase/server";
import { haalConcept } from "../../projecten/[id]/factuur/gegevens";
import LosseFactuurFormulier from "./LosseFactuurFormulier";

export const metadata: Metadata = { title: "Losse factuur" };

const UUID = /^[0-9a-f-]{36}$/i;

export default async function LosseFactuurPagina({ searchParams }: PageProps<"/facturen/nieuw">) {
  const { project, klant } = await searchParams;

  if (typeof project === "string" && UUID.test(project)) {
    const concept = await haalConcept(project);
    if (!concept) notFound();
    return (
      <Opmaak titel="Losse factuur" terug={{ href: `/projecten/${concept.project.id}`, label: concept.project.naam }} voor={concept.project.klant.naam}>
        <LosseFactuurFormulier
          projectId={concept.project.id}
          klantId={null}
          standaardBetreft={concept.project.naam}
          offerteDelen={concept.offerteDelen}
          vandaag={vandaagIso()}
          betaaltermijn={concept.betaaltermijn}
        />
      </Opmaak>
    );
  }

  if (typeof klant === "string" && UUID.test(klant)) {
    const supabase = await maakSupabaseServerClient();
    const [{ data }, { data: bedrijf }] = await Promise.all([
      supabase.from("klanten").select("id, naam").eq("id", klant).maybeSingle(),
      supabase.from("bedrijf").select("betaaltermijn_dagen").eq("id", 1).maybeSingle(),
    ]);
    if (!data) notFound();
    return (
      <Opmaak titel="Losse factuur" terug={{ href: `/klanten/${data.id}`, label: data.naam }} voor={data.naam}>
        <LosseFactuurFormulier projectId={null} klantId={data.id} standaardBetreft="" offerteDelen={[]} vandaag={vandaagIso()} betaaltermijn={bedrijf?.betaaltermijn_dagen ?? 14} />
      </Opmaak>
    );
  }

  notFound();
}

function Opmaak({
  titel,
  terug,
  voor,
  children,
}: {
  titel: string;
  terug: { href: string; label: string };
  voor: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-1 flex-col">
      <PaginaKop titel={titel} terug={terug} />
      <main className="mx-auto w-full max-w-2xl px-4 py-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <p className="mb-4 text-sm text-gray-600">
          Voor <strong>{voor}</strong>. Bijvoorbeeld een startnota of een termijn; voor uren en materiaal gebruik je &quot;Factuur maken van werkbon&quot;.
        </p>
        {children}
      </main>
    </div>
  );
}
