import type { Metadata } from "next";
import Link from "next/link";
import MenuBalk from "@/components/MenuBalk";
import PaginaKop from "@/components/PaginaKop";
import { dagnaam, isIsoDatum, korteDatum, maandagVan, plusDagen, vandaagIso, weeknummer } from "@/lib/datum";
import { JOB_KLEUR, JOB_LABEL, toonDuur, type Job } from "@/lib/registraties";
import { maakSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Uren" };

type UrenRegel = {
  datum: string;
  job: Job;
  minuten: number | null;
  medewerker_naam: string | null;
  project: { id: string; naam: string; projectnummer: string; klant: { naam: string } | null } | null;
};

// Telt minuten op per sleutel en geeft ze terug van groot naar klein.
function optellen<T>(regels: UrenRegel[], sleutel: (r: UrenRegel) => string, info: (r: UrenRegel) => T) {
  const totalen = new Map<string, { minuten: number; info: T }>();
  for (const r of regels) {
    const k = sleutel(r);
    const huidig = totalen.get(k) ?? { minuten: 0, info: info(r) };
    huidig.minuten += r.minuten ?? 0;
    totalen.set(k, huidig);
  }
  return [...totalen.entries()].sort(([, a], [, b]) => b.minuten - a.minuten);
}

export default async function UrenPagina({ searchParams }: PageProps<"/uren">) {
  const { week } = await searchParams;
  const vandaag = vandaagIso();
  const maandag = maandagVan(isIsoDatum(week) ? week : vandaag);
  const zondag = plusDagen(maandag, 6);
  const dagen = Array.from({ length: 7 }, (_, i) => plusDagen(maandag, i));

  const supabase = await maakSupabaseServerClient();
  const { data, error } = await supabase
    .from("registraties")
    .select("datum, job, minuten, medewerker_naam, project:projecten(id, naam, projectnummer, klant:klanten(naam))")
    .eq("soort", "werkuren")
    .gte("datum", maandag)
    .lte("datum", zondag);
  const regels = (data ?? []) as unknown as UrenRegel[];

  const totaal = regels.reduce((som, r) => som + (r.minuten ?? 0), 0);
  const perDag = new Map(dagen.map((d) => [d, 0]));
  for (const r of regels) perDag.set(r.datum, (perDag.get(r.datum) ?? 0) + (r.minuten ?? 0));
  const perProject = optellen(regels, (r) => r.project?.id ?? "?", (r) => r.project);
  const perJob = optellen(regels, (r) => r.job, (r) => r.job);
  const perPersoon = optellen(regels, (r) => r.medewerker_naam?.trim() || "Ik", (r) => r.medewerker_naam?.trim() || "Ik");
  const grootsteDag = Math.max(60, ...perDag.values());

  const navKnop = "rounded-lg bg-white/15 px-3 py-1.5 text-sm font-semibold text-white hover:bg-white hover:text-merk-donker";

  return (
    <div className="flex flex-1 flex-col pb-24">
      <PaginaKop titel={`Uren week ${weeknummer(maandag)}`} />
      <nav aria-label="Week kiezen" className="flex items-center justify-between gap-2 bg-merk-donker px-5 pb-3">
        <Link href={`/uren?week=${plusDagen(maandag, -7)}`} className={navKnop}>← Vorige</Link>
        <Link href="/uren" className={navKnop}>Deze week</Link>
        <Link href={`/uren?week=${plusDagen(maandag, 7)}`} className={navKnop}>Volgende →</Link>
      </nav>

      <main className="mx-auto flex w-full max-w-xl flex-col gap-5 px-5 py-5">
        {error && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            De uren konden niet worden geladen. Controleer je internetverbinding en probeer het opnieuw.
          </p>
        )}

        <section className="rounded-2xl bg-merk-donker p-4 text-white">
          <p className="text-sm text-white/80">
            Totaal {korteDatum(maandag)} – {korteDatum(zondag)}
          </p>
          <p className="text-3xl font-semibold">{toonDuur(totaal)}</p>
        </section>

        <Blok titel="Exporteren naar Excel">
          <form action="/uren/export" className="flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-3">
              {(["van", "tot"] as const).map((naam) => (
                <label key={naam} className="flex flex-col gap-1 text-sm font-medium text-gray-700">
                  {naam === "van" ? "Van" : "Tot en met"}
                  <input
                    key={maandag}
                    type="date"
                    name={naam}
                    required
                    defaultValue={naam === "van" ? maandag : zondag}
                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-base"
                  />
                </label>
              ))}
            </div>
            <button type="submit" className="rounded-lg bg-merk-donker py-2.5 font-semibold text-white hover:bg-merk-licht">⬇ Uren downloaden</button>
          </form>
        </Blok>

        <Blok titel="Per dag">
          <ul className="flex flex-col gap-1.5">
            {dagen.map((d) => {
              const minuten = perDag.get(d) ?? 0;
              return (
                <li key={d} className="grid grid-cols-[6.5rem_1fr_4.5rem] items-center gap-2 text-sm">
                  <span className={`first-letter:uppercase ${d === vandaag ? "font-semibold text-merk-donker" : "text-gray-700"}`}>
                    {dagnaam(d).slice(0, 2)} {korteDatum(d)}
                  </span>
                  <span className="h-3 overflow-hidden rounded-full bg-gray-100" aria-hidden>
                    <span className="block h-full rounded-full bg-merk-licht" style={{ width: `${(minuten / grootsteDag) * 100}%` }} />
                  </span>
                  <span className="text-right font-medium">{minuten ? toonDuur(minuten) : "—"}</span>
                </li>
              );
            })}
          </ul>
        </Blok>

        <Blok titel="Per project">
          {perProject.length === 0 ? (
            <Leeg />
          ) : (
            <ul className="-mx-4 divide-y divide-gray-100">
              {perProject.map(([id, { minuten, info }]) => (
                <li key={id}>
                  <Link href={info ? `/projecten/${info.id}/werkbon` : "#"} className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-merk-zacht">
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{info?.naam ?? "Onbekend project"}</span>
                      <span className="block truncate text-xs text-gray-500">
                        {info?.klant?.naam}
                        {info && ` · ${info.projectnummer}`}
                      </span>
                    </span>
                    <span className="shrink-0 font-semibold">{toonDuur(minuten)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Blok>

        <Blok titel="Per soort werk">
          {perJob.length === 0 ? (
            <Leeg />
          ) : (
            <ul className="flex flex-col gap-2">
              {perJob.map(([job, { minuten }]) => (
                <li key={job} className="flex items-center justify-between">
                  <span className={`rounded-full px-2.5 py-0.5 text-sm font-semibold ${JOB_KLEUR[job as Job]}`}>{JOB_LABEL[job as Job]}</span>
                  <span className="font-semibold">{toonDuur(minuten)}</span>
                </li>
              ))}
            </ul>
          )}
        </Blok>

        <Blok titel="Per persoon">
          {perPersoon.length === 0 ? (
            <Leeg />
          ) : (
            <ul className="flex flex-col gap-2">
              {perPersoon.map(([naam, { minuten }]) => (
                <li key={naam} className="flex items-center justify-between">
                  <span>{naam}</span>
                  <span className="font-semibold">{toonDuur(minuten)}</span>
                </li>
              ))}
            </ul>
          )}
        </Blok>
      </main>

      <MenuBalk />
    </div>
  );
}

function Leeg() {
  return <p className="text-sm text-gray-500">Geen uren in deze week.</p>;
}

function Blok({ titel, children }: { titel: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-4">
      <h2 className="mb-3 text-lg font-semibold text-merk-donker">{titel}</h2>
      {children}
    </section>
  );
}
