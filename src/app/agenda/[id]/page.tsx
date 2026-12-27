import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PaginaKop from "@/components/PaginaKop";
import VerwijderKnop from "@/components/VerwijderKnop";
import { maandagVan } from "@/lib/datum";
import { maakSupabaseServerClient } from "@/lib/supabase/server";
import { afspraakVerwijderen } from "../acties";
import AfspraakFormulier, { type AfspraakInvoer } from "../AfspraakFormulier";
import { haalAgendaKeuzes } from "../keuzes";

export const metadata: Metadata = { title: "Afspraak wijzigen" };

export default async function AfspraakPagina({ params }: PageProps<"/agenda/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await maakSupabaseServerClient();
  const { data } = await supabase
    .from("afspraken")
    .select("id, datum, begintijd, project_id, klant_id, notitie")
    .eq("id", id)
    .maybeSingle();
  const afspraak = data as AfspraakInvoer | null;
  if (!afspraak) notFound();

  const { projecten, klanten } = await haalAgendaKeuzes(afspraak.project_id);

  return (
    <div className="flex flex-1 flex-col">
      <PaginaKop titel="Afspraak wijzigen" terug={{ href: `/agenda?week=${maandagVan(afspraak.datum)}`, label: "Agenda" }} />
      <main className="mx-auto flex w-full max-w-xl flex-col gap-8 px-5 py-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <AfspraakFormulier projecten={projecten} klanten={klanten} afspraak={afspraak} startDatum={afspraak.datum} />
        <VerwijderKnop
          actie={afspraakVerwijderen.bind(null, afspraak.id, afspraak.datum)}
          vraag="Weet je zeker dat je deze afspraak wilt verwijderen?"
          label="Afspraak verwijderen"
        />
      </main>
    </div>
  );
}
