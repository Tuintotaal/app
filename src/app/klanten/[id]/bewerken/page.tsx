import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PaginaKop from "@/components/PaginaKop";
import VerwijderKnop from "@/components/VerwijderKnop";
import { KLANT_VELDEN, type Klant } from "@/lib/klanten";
import { maakSupabaseServerClient } from "@/lib/supabase/server";
import { klantVerwijderen } from "../../acties";
import KlantFormulier from "../../KlantFormulier";

export const metadata: Metadata = { title: "Klant wijzigen" };

export default async function KlantWijzigenPagina({
  params,
}: PageProps<"/klanten/[id]/bewerken">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await maakSupabaseServerClient();
  const { data } = await supabase.from("klanten").select(KLANT_VELDEN).eq("id", id).maybeSingle();
  const klant = data as Klant | null;
  if (!klant) notFound();

  return (
    <div className="flex flex-1 flex-col">
      <PaginaKop titel="Klant wijzigen" terug={{ href: `/klanten/${klant.id}`, label: klant.naam }} />
      <main className="mx-auto flex w-full max-w-xl flex-col gap-8 px-5 py-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <KlantFormulier klant={klant} />
        <VerwijderKnop
          actie={klantVerwijderen.bind(null, klant.id)}
          vraag={`Weet je zeker dat je ${klant.naam} wilt verwijderen? Dit kan niet ongedaan worden gemaakt.`}
          label="Klant verwijderen"
        />
      </main>
    </div>
  );
}
