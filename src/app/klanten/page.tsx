import type { Metadata } from "next";
import Link from "next/link";
import MenuBalk from "@/components/MenuBalk";
import PaginaKop from "@/components/PaginaKop";
import { KLANT_VELDEN, type Klant } from "@/lib/klanten";
import { maakSupabaseServerClient } from "@/lib/supabase/server";
import KlantenLijst from "./KlantenLijst";

export const metadata: Metadata = { title: "Klanten" };

export default async function KlantenPagina() {
  const supabase = await maakSupabaseServerClient();
  const { data, error } = await supabase.from("klanten").select(KLANT_VELDEN);

  const klanten = ((data ?? []) as Klant[]).sort((a, b) =>
    a.naam.localeCompare(b.naam, "nl", { sensitivity: "base" }),
  );

  return (
    <div className="flex flex-1 flex-col pb-24">
      <PaginaKop
        titel="Klanten"
        rechts={
          <Link
            href="/klanten/nieuw"
            className="shrink-0 rounded-lg bg-merk-licht px-3 py-2 text-sm font-semibold text-white hover:bg-white hover:text-merk-donker"
          >
            + Nieuwe klant
          </Link>
        }
      />

      <Link
        href="/klanten/importeren"
        className="px-5 pt-3 text-sm font-semibold text-merk-donker underline"
      >
        Klanten importeren uit Excel
      </Link>

      {error ? (
        <p role="alert" className="m-5 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          De klanten konden niet worden geladen. Controleer je internetverbinding en probeer het opnieuw.
        </p>
      ) : (
        <KlantenLijst klanten={klanten} />
      )}

      <MenuBalk />
    </div>
  );
}
