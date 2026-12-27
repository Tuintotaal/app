import type { Metadata } from "next";
import Link from "next/link";
import AfspraakRegel from "@/components/AfspraakRegel";
import MenuBalk from "@/components/MenuBalk";
import PaginaKop from "@/components/PaginaKop";
import { AFSPRAAK_VELDEN, sorteerAfspraken, type Afspraak } from "@/lib/agenda";
import { dagnaam, isIsoDatum, korteDatum, maandagVan, plusDagen, vandaagIso, weeknummer } from "@/lib/datum";
import { maakSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Agenda" };

export default async function AgendaPagina({ searchParams }: PageProps<"/agenda">) {
  const { week } = await searchParams;
  const vandaag = vandaagIso();
  const maandag = maandagVan(isIsoDatum(week) ? week : vandaag);
  const zondag = plusDagen(maandag, 6);
  const dagen = Array.from({ length: 7 }, (_, i) => plusDagen(maandag, i));

  const supabase = await maakSupabaseServerClient();
  const { data, error } = await supabase
    .from("afspraken")
    .select(AFSPRAAK_VELDEN)
    .gte("datum", maandag)
    .lte("datum", zondag);
  const afspraken = sorteerAfspraken((data ?? []) as unknown as Afspraak[]);

  const navKnop = "rounded-lg bg-white/15 px-3 py-1.5 text-sm font-semibold text-white hover:bg-white hover:text-merk-donker";

  return (
    <div className="flex flex-1 flex-col pb-24">
      <PaginaKop
        titel={`Week ${weeknummer(maandag)}`}
        rechts={
          <Link href={`/agenda/nieuw?datum=${maandag <= vandaag && vandaag <= zondag ? vandaag : maandag}`} className="shrink-0 rounded-lg bg-merk-licht px-3 py-2 text-sm font-semibold text-white hover:bg-white hover:text-merk-donker">
            + Inplannen
          </Link>
        }
      />
      <nav aria-label="Week kiezen" className="flex items-center justify-between gap-2 bg-merk-donker px-5 pb-3">
        <Link href={`/agenda?week=${plusDagen(maandag, -7)}`} className={navKnop}>← Vorige</Link>
        <Link href="/agenda" className={navKnop}>Deze week</Link>
        <Link href={`/agenda?week=${plusDagen(maandag, 7)}`} className={navKnop}>Volgende →</Link>
      </nav>

      {error && (
        <p role="alert" className="m-5 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          De agenda kon niet worden geladen. Controleer je internetverbinding en probeer het opnieuw.
        </p>
      )}

      {dagen.map((dag) => {
        const vanDag = afspraken.filter((a) => a.datum === dag);
        const isVandaag = dag === vandaag;
        return (
          <section key={dag} aria-label={`${dagnaam(dag)} ${korteDatum(dag)}`} className={isVandaag ? "border-l-4 border-merk-licht" : ""}>
            <h2 className={`flex items-center justify-between px-5 py-2 text-sm font-semibold ${isVandaag ? "bg-merk-licht text-white" : "bg-merk-zacht text-merk-donker"}`}>
              <span className="first-letter:uppercase">
                {dagnaam(dag)} {korteDatum(dag)}
                {isVandaag && " · Vandaag"}
              </span>
              <Link href={`/agenda/nieuw?datum=${dag}`} aria-label={`Inplannen op ${dagnaam(dag)}`} className="rounded-full px-2 text-lg leading-none hover:bg-white/30">
                +
              </Link>
            </h2>
            {vanDag.length === 0 ? (
              <p className="px-5 py-2 text-sm text-gray-400">Niets ingepland</p>
            ) : (
              <ul className="divide-y divide-gray-100">
                {vanDag.map((a) => (
                  <AfspraakRegel key={a.id} afspraak={a} />
                ))}
              </ul>
            )}
          </section>
        );
      })}

      <MenuBalk />
    </div>
  );
}
