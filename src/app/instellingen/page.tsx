import type { Metadata } from "next";
import PaginaKop from "@/components/PaginaKop";
import MenuBalk from "@/components/MenuBalk";
import { toonDatum } from "@/lib/datum";
import { decimaalNaarCenten, toonBedrag } from "@/lib/geld";
import { maakSupabaseServerClient } from "@/lib/supabase/server";
import { haalArtikelen, haalGroepen } from "../prijzen/haalPrijslijst";
import BedrijfFormulier, { type Bedrijf, type UurtariefKeuze } from "./BedrijfFormulier";

export const metadata: Metadata = { title: "Bedrijfsgegevens" };

export default async function InstellingenPagina() {
  const supabase = await maakSupabaseServerClient();
  const [{ data }, groepen, { artikelen }] = await Promise.all([
    supabase.from("bedrijf").select("*").eq("id", 1).maybeSingle(),
    haalGroepen(),
    haalArtikelen(),
  ]);

  // Uurtarieven: artikelen uit groepen van soort "uren".
  const urenGroepen = new Set(groepen.filter((g) => g.soort === "uren").map((g) => g.id));
  const uurtarieven: UurtariefKeuze[] = artikelen
    .filter((a) => urenGroepen.has(a.groep_id))
    .map((a) => ({ id: a.id, code: a.code, naam: a.naam, prijs: toonBedrag(decimaalNaarCenten(a.verkoopprijs) ?? 0) }));

  return (
    <div className="flex flex-1 flex-col">
      <PaginaKop titel="Bedrijfsgegevens" />
      <main className="mx-auto w-full max-w-xl px-5 py-6 pb-28">
        <section className="mb-8 rounded-2xl border-2 border-merk-licht bg-merk-zacht p-4">
          <h2 className="text-lg font-semibold text-merk-donker">Back-up</h2>
          <p className="mt-1 text-sm text-gray-700">
            Download al je gegevens in één bestand: klanten, projecten, prijslijst, offertes, werkbonnen, agenda en facturen.
            Het gratis abonnement van Supabase maakt zelf geen back-ups, dus doe dit regelmatig (bijvoorbeeld elke maand)
            en bewaar het bestand op een veilige plek. Er staan klantgegevens in.
          </p>
          <a
            href="/export"
            download
            className="mt-3 inline-flex items-center gap-2 rounded-lg bg-merk-donker px-4 py-2.5 font-semibold text-white hover:bg-merk-licht"
          >
            ⬇ Alles exporteren
          </a>
          <p className="mt-2 text-xs text-gray-500">
            {data?.laatste_backup_op
              ? `Laatste back-up gedownload op ${toonDatum(String(data.laatste_backup_op).slice(0, 10))}. `
              : "Je hebt nog nooit zelf een back-up gedownload. "}
            Foto&apos;s zitten er niet in; die blijven veilig in Supabase staan. Daarnaast maakt GitHub elke zondagnacht
            automatisch een versleutelde back-up.
          </p>
        </section>

        {data ? (
          <BedrijfFormulier bedrijf={data as Bedrijf} uurtarieven={uurtarieven} />
        ) : (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            De bedrijfsgegevens konden niet worden geladen. Controleer je internetverbinding en probeer het opnieuw.
          </p>
        )}
      </main>
      <MenuBalk />
    </div>
  );
}
