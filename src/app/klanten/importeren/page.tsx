import type { Metadata } from "next";
import PaginaKop from "@/components/PaginaKop";
import type { BestaandeKlant } from "@/lib/klantenimport";
import { maakSupabaseServerClient } from "@/lib/supabase/server";
import ImportScherm from "./ImportScherm";

export const metadata: Metadata = { title: "Klanten importeren" };

const PER_KEER = 1000; // Supabase geeft maximaal 1000 rijen per keer

export default async function KlantenImporterenPagina() {
  const supabase = await maakSupabaseServerClient();
  const bestaand: BestaandeKlant[] = [];
  let mislukt = false;
  for (let van = 0; ; van += PER_KEER) {
    const { data, error } = await supabase
      .from("klanten")
      .select("klantnummer, naam, adres, postcode")
      .order("klantnummer")
      .range(van, van + PER_KEER - 1);
    if (error) mislukt = true;
    bestaand.push(...((data ?? []) as BestaandeKlant[]));
    if (error || !data || data.length < PER_KEER) break;
  }

  return (
    <div className="flex flex-1 flex-col">
      <PaginaKop titel="Klanten importeren" terug={{ href: "/klanten", label: "Klanten" }} />
      <main className="mx-auto w-full max-w-xl px-5 py-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        {mislukt ? (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            De klanten konden niet worden geladen. Controleer je internetverbinding en probeer het opnieuw.
          </p>
        ) : (
          <ImportScherm bestaand={bestaand} />
        )}
      </main>
    </div>
  );
}
