import type { Metadata } from "next";
import { notFound } from "next/navigation";
import MenuBalk from "@/components/MenuBalk";
import PaginaKop from "@/components/PaginaKop";
import { REGISTRATIE_VELDEN, type Registratie } from "@/lib/registraties";
import { maakSupabaseServerClient } from "@/lib/supabase/server";
import { haalProject } from "./gegevens";
import ToevoegKnoppen from "./ToevoegKnoppen";
import WerkbonLijst from "./WerkbonLijst";

export const metadata: Metadata = { title: "Werkbon" };

export default async function WerkbonPagina({ params }: PageProps<"/projecten/[id]/werkbon">) {
  const { id } = await params;
  const project = await haalProject(id);
  if (!project) notFound();

  const supabase = await maakSupabaseServerClient();
  const { data, error } = await supabase
    .from("registraties")
    .select(REGISTRATIE_VELDEN)
    .eq("project_id", id)
    .eq("status", "open")
    .order("datum", { ascending: false })
    .order("begintijd", { ascending: true, nullsFirst: false })
    .order("aangemaakt_op", { ascending: true });

  return (
    <div className="flex flex-1 flex-col pb-24">
      <PaginaKop titel="Werkbon" terug={{ href: `/projecten/${project.id}`, label: project.naam }} />
      <div className="px-5 py-4">
        <ToevoegKnoppen projectId={project.id} />
      </div>
      {error ? (
        <p role="alert" className="m-5 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          De werkbon kon niet worden geladen. Controleer je internetverbinding en probeer het opnieuw.
        </p>
      ) : (
        <WerkbonLijst projectId={project.id} registraties={(data ?? []) as Registratie[]} />
      )}
      <MenuBalk />
    </div>
  );
}
