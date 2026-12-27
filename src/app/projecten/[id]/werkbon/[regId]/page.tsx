import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PaginaKop from "@/components/PaginaKop";
import VerwijderKnop from "@/components/VerwijderKnop";
import { vandaagIso } from "@/lib/datum";
import { REGISTRATIE_VELDEN, SOORT_LABEL, standaardJob, type Registratie } from "@/lib/registraties";
import { maakSupabaseServerClient } from "@/lib/supabase/server";
import { registratieVerwijderen } from "../acties";
import { haalKeuzes, haalProject, haalStandaardTariefId } from "../gegevens";
import RegistratieFormulier from "../RegistratieFormulier";

export const metadata: Metadata = { title: "Registratie wijzigen" };

export default async function RegistratiePagina({ params }: PageProps<"/projecten/[id]/werkbon/[regId]">) {
  const { id, regId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(regId)) notFound();

  const supabase = await maakSupabaseServerClient();
  const [project, { data }] = await Promise.all([
    haalProject(id),
    supabase.from("registraties").select(REGISTRATIE_VELDEN).eq("id", regId).eq("project_id", id).maybeSingle(),
  ]);
  const registratie = data as Registratie | null;
  if (!project || !registratie) notFound();

  const [keuzes, standaardTariefId] = await Promise.all([
    haalKeuzes(registratie.soort),
    registratie.soort === "werkuren" ? haalStandaardTariefId(registratie.job) : null,
  ]);
  const terug = { href: `/projecten/${project.id}/werkbon`, label: project.naam };

  return (
    <div className="flex flex-1 flex-col">
      <PaginaKop titel={`${SOORT_LABEL[registratie.soort]} wijzigen`} terug={terug} />
      <main className="mx-auto flex w-full max-w-xl flex-col gap-8 px-5 py-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        {registratie.status === "gefactureerd" ? (
          <p className="rounded-lg bg-merk-zacht px-3 py-2 text-sm text-merk-donker">
            Deze registratie is al gefactureerd en kan niet meer worden gewijzigd.
          </p>
        ) : (
          <>
            <RegistratieFormulier
              projectId={project.id}
              soort={registratie.soort}
              standaardJob={standaardJob(project.soort)}
              registratie={registratie}
              standaardTariefId={standaardTariefId}
              vandaag={vandaagIso()}
              groepen={keuzes.groepen}
              artikelen={keuzes.artikelen}
            />
            <VerwijderKnop
              actie={registratieVerwijderen.bind(null, registratie.id, project.id)}
              vraag="Weet je zeker dat je deze registratie wilt verwijderen?"
              label="Registratie verwijderen"
            />
          </>
        )}
      </main>
    </div>
  );
}
