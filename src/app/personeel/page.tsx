import type { Metadata } from "next";
import Link from "next/link";
import MenuBalk from "@/components/MenuBalk";
import PaginaKop from "@/components/PaginaKop";
import { vandaagIso } from "@/lib/datum";
import { haalAlles } from "@/lib/supabase/haalAlles";
import { maakSupabaseServerClient } from "@/lib/supabase/server";
import { toonUren, zoekMedewerker, type Verlof } from "@/lib/verlof";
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
    haalAlles<{ datum: string; medewerker_naam: string | null; minuten: number | null }>((a, b) =>
      supabase.from("registraties").select("datum, medewerker_naam, minuten").eq("soort", "werkuren").gte("datum", `${jaar - 1}-01-01`).lte("datum", eind).order("id").range(a, b),
    ),
  ]);
  const mislukt = Boolean(error || rechtenFout || verlof.fout || gewerkt.fout);

  // Gewerkte uren komen van de werkbonnen, op naam. Wat bij niemand past, wordt onderaan genoemd.
  const gewerktPer = new Map<string, { dit: number; vorig: number }>();
  const losseUren = new Map<string, number>();
  for (const r of gewerkt.rijen) {
    const naam = r.medewerker_naam?.trim() ?? "";
    const minuten = r.minuten ?? 0;
    const wie = zoekMedewerker(naam, medewerkers ?? []);
    const ditJaar = r.datum >= begin;
    if (wie) {
      const som = gewerktPer.get(wie.id) ?? { dit: 0, vorig: 0 };
      som[ditJaar ? "dit" : "vorig"] += minuten;
      gewerktPer.set(wie.id, som);
    } else if (ditJaar) {
      losseUren.set(naam || "Zonder naam", (losseUren.get(naam || "Zonder naam") ?? 0) + minuten);
    }
  }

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
                  gewerkt={gewerktPer.get(m.id) ?? { dit: 0, vorig: 0 }}
                />
              );
            })}
            {losseUren.size > 0 && (
              <section className="rounded-2xl border border-gray-200 bg-white p-4 text-sm">
                <h2 className="font-semibold text-merk-donker">Gewerkte uren van anderen in {jaar}</h2>
                <ul className="mt-2 flex flex-col gap-1">
                  {[...losseUren].map(([naam, minuten]) => (
                    <li key={naam} className="flex justify-between gap-3">
                      <span>{naam}</span>
                      <strong>{toonUren(minuten)} uur</strong>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-xs text-gray-500">Deze namen staan niet bij personeel. Horen uren bij een medewerker? Zet dan op de werkbon de naam van die medewerker.</p>
              </section>
            )}
            <MedewerkerToevoegen leeg={!medewerkers?.length} />
          </>
        )}
      </main>
      <MenuBalk />
    </div>
  );
}
