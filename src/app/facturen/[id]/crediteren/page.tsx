import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import PaginaKop from "@/components/PaginaKop";
import { vandaagIso } from "@/lib/datum";
import { uitDatabase, type FactuurregelRij } from "@/lib/facturen";
import { maakSupabaseServerClient } from "@/lib/supabase/server";
import CreditFormulier from "./CreditFormulier";

export const metadata: Metadata = { title: "Creditfactuur maken" };

export default async function CrediterenPagina({ params }: PageProps<"/facturen/[id]/crediteren">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await maakSupabaseServerClient();
  const [{ data }, { data: bestaandeCredit }, { count: aantalRegistraties }] = await Promise.all([
    supabase
      .from("facturen")
      .select("id, factuurnummer, status, credit_van, klant:klanten(naam), regels:factuurregels(id, volgorde, blok, omschrijving, aantal, eenheid, prijs, btw, offerte_id)")
      .eq("id", id)
      .maybeSingle(),
    supabase.from("facturen").select("id").eq("credit_van", id).maybeSingle(),
    supabase.from("registraties").select("id", { count: "exact", head: true }).eq("factuur_id", id),
  ]);
  const factuur = data as unknown as {
    id: string;
    factuurnummer: string;
    status: string;
    credit_van: string | null;
    klant: { naam: string } | null;
    regels: FactuurregelRij[];
  } | null;
  if (!factuur) notFound();

  // Alleen een gewone factuur die open of betaald is, en nog geen creditfactuur heeft.
  if (factuur.credit_van || bestaandeCredit || !["open", "betaald"].includes(factuur.status)) {
    redirect(`/facturen/${factuur.id}`);
  }

  return (
    <div className="flex flex-1 flex-col">
      <PaginaKop titel="Creditfactuur" terug={{ href: `/facturen/${factuur.id}`, label: `Factuur ${factuur.factuurnummer}` }} />
      <main className="mx-auto w-full max-w-2xl px-4 py-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <p className="mb-4 text-sm text-gray-600">
          Creditfactuur voor factuur <strong>{factuur.factuurnummer}</strong>
          {factuur.klant && <> van <strong>{factuur.klant.naam}</strong></>}. De creditfactuur krijgt een eigen nummer en dezelfde
          regels met een minbedrag.
        </p>
        <CreditFormulier
          factuurId={factuur.id}
          factuurnummer={factuur.factuurnummer}
          regels={uitDatabase(factuur.regels)}
          aantalRegistraties={aantalRegistraties ?? 0}
          isBetaald={factuur.status === "betaald"}
          vandaag={vandaagIso()}
        />
      </main>
    </div>
  );
}
