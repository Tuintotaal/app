import type { Metadata } from "next";
import Link from "next/link";
import MenuBalk from "@/components/MenuBalk";
import PaginaKop from "@/components/PaginaKop";
import { vandaagIso } from "@/lib/datum";
import { haalAlles } from "@/lib/supabase/haalAlles";
import { maakSupabaseServerClient } from "@/lib/supabase/server";
import type { Verlof } from "@/lib/verlof";
import MedewerkerKaart, { MedewerkerToevoegen } from "./MedewerkerKaart";

export const metadata: Metadata = { title: "Personeel" };

type Recht = { medewerker_id: string; vakantie_minuten: number; atv_minuten: number };

export default async function PersoneelPagina({ searchParams }: PageProps<"/personeel">) {
  const { jaar: jaarParam } = await searchParams;
  const vandaag = vandaagIso();
  const jaar = typeof jaarParam === "string" && /^20\d{2}$/.test(jaarParam) ? Number(jaarParam) : Number(vandaag.slice(0, 4));
  const [begin, eind] = [`${jaar}-01-01`, `${jaar}-12-31`];

  const supabase = await maakSupabaseServerClient();
  const [{ data: medewerkers, error }, { data: rechten, error: rechtenFout }, verlof, gewerkt] = await Promise.all([
    supabase.from("medewerkers").select("id, naam").order("naam"),
    supabase.from("verlofrechten").select("medewerker_id, vakantie_minuten, atv_minuten").eq("jaar", jaar),
    haalAlles<Verlof>((a, b) =>
      supabase.from("verlof").select("id, medewerker_id, soort, van, tot, minuten, status, notitie").gte("van", begin).lte("van", eind).order("van", { ascending: false }).order("id").range(a, b),
    ),
    haalAlles<{ medewerker_naam: string; minuten: number | null }>((a, b) =>
      supabase.from("registraties").select("medewerker_naam, minuten").eq("soort", "werkuren").not("medewerker_naam", "is", null).gte("datum", begin).lte("datum", eind).order("id").range(a, b),
    ),
  ]);
  const mislukt = Boolean(error || rechtenFout || verlof.fout || gewerkt.fout);

  // Gewerkte uren komen van de werkbonnen, op naam.
  const sleutel = (naam: string) => naam.trim().toLowerCase();
  const perNaam = new Map<string, number>();
  for (const r of gewerkt.rijen) perNaam.set(sleutel(r.medewerker_naam), (perNaam.get(sleutel(r.medewerker_naam)) ?? 0) + (r.minuten ?? 0));

  const navKnop = "rounded-lg bg-white/15 px-3 py-1.5 text-sm font-semibold text-white hover:bg-white hover:text-merk-donker";
  return (
    <div className="flex flex-1 flex-col pb-24">
      <PaginaKop titel={`Personeel ${jaar}`} />
      <nav aria-label="Jaar kiezen" className="flex items-center justify-between gap-2 bg-merk-donker px-5 pb-3">
        <Link href={`/personeel?jaar=${jaar - 1}`} className={navKnop}>← {jaar - 1}</Link>
        <Link href="/personeel" className={navKnop}>Dit jaar</Link>
        <Link href={`/personeel?jaar=${jaar + 1}`} className={navKnop}>{jaar + 1} →</Link>
      </nav>
      <main className="mx-auto flex w-full max-w-xl flex-col gap-5 px-5 py-5">
        {mislukt ? (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            Het personeel kon niet worden geladen. Controleer je internetverbinding en probeer het opnieuw.
          </p>
        ) : (
          <>
            {(medewerkers ?? []).map((m) => {
              const recht = ((rechten ?? []) as Recht[]).find((r) => r.medewerker_id === m.id);
              return (
                <MedewerkerKaart
                  key={`${m.id}-${jaar}`}
                  medewerker={m}
                  jaar={jaar}
                  vandaag={vandaag}
                  recht={recht ? { vakantie: recht.vakantie_minuten, atv: recht.atv_minuten } : null}
                  verlof={verlof.rijen.filter((v) => v.medewerker_id === m.id)}
                  gewerkt={perNaam.get(sleutel(m.naam)) ?? 0}
                />
              );
            })}
            <MedewerkerToevoegen leeg={!medewerkers?.length} />
          </>
        )}
      </main>
      <MenuBalk />
    </div>
  );
}
