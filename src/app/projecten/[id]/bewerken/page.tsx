import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PaginaKop from "@/components/PaginaKop";
import VerwijderKnop from "@/components/VerwijderKnop";
import { vandaagIso } from "@/lib/datum";
import { PROJECT_VELDEN, type Project } from "@/lib/projecten";
import { maakSupabaseServerClient } from "@/lib/supabase/server";
import { projectVerwijderen } from "../../acties";
import { haalKlantKeuzes } from "../../klantkeuzes";
import ProjectFormulier from "../../ProjectFormulier";

export const metadata: Metadata = { title: "Project wijzigen" };

export default async function ProjectWijzigenPagina({
  params,
}: PageProps<"/projecten/[id]/bewerken">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await maakSupabaseServerClient();
  const [{ data }, klanten] = await Promise.all([
    supabase.from("projecten").select(PROJECT_VELDEN).eq("id", id).maybeSingle(),
    haalKlantKeuzes(),
  ]);
  const project = data as Project | null;
  if (!project) notFound();

  return (
    <div className="flex flex-1 flex-col">
      <PaginaKop titel="Project wijzigen" terug={{ href: `/projecten/${project.id}`, label: project.naam }} />
      <main className="mx-auto flex w-full max-w-xl flex-col gap-8 px-5 py-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <p className="text-sm text-gray-500">Projectnummer {project.projectnummer}</p>
        <ProjectFormulier klanten={klanten} project={project} vandaag={vandaagIso()} />
        <VerwijderKnop
          actie={projectVerwijderen.bind(null, project.id)}
          vraag={`Weet je zeker dat je project ${project.projectnummer} "${project.naam}" wilt verwijderen? Ook de foto's worden verwijderd. Dit kan niet ongedaan worden gemaakt.`}
          label="Project verwijderen"
        />
      </main>
    </div>
  );
}
