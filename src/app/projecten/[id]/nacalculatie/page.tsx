import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import MenuBalk from "@/components/MenuBalk";
import PaginaKop from "@/components/PaginaKop";
import { isIsoDatum, toonDatum } from "@/lib/datum";
import { toonAantal, toonBedrag } from "@/lib/geld";
import { berekenNacalculatie, type Groep, type NacalculatieInvoer } from "@/lib/nacalculatie";
import { JOB_KLEUR, JOB_LABEL, toonDuur } from "@/lib/registraties";
import { haalAlles } from "@/lib/supabase/haalAlles";
import { maakSupabaseServerClient } from "@/lib/supabase/server";
import { haalProject } from "../werkbon/gegevens";

export const metadata: Metadata = { title: "Nacalculatie" };

const invoer = "w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-base outline-none focus:border-merk-licht";

export default async function NacalculatiePagina({ params, searchParams }: PageProps<"/projecten/[id]/nacalculatie">) {
  const [{ id }, zoek] = await Promise.all([params, searchParams]);
  const project = await haalProject(id);
  if (!project) notFound();
  const van = isIsoDatum(zoek.van) ? zoek.van : "";
  const tot = isIsoDatum(zoek.tot) ? zoek.tot : "";
  const omgekeerd = Boolean(van && tot && van > tot);

  // Alles telt mee: wat nog open staat én wat al gefactureerd is.
  const supabase = await maakSupabaseServerClient();
  const { rijen, fout } = omgekeerd
    ? { rijen: [], fout: false }
    : await haalAlles<NacalculatieInvoer>((a, b) => {
        let vraag = supabase
          .from("registraties")
          .select("datum, soort, job, minuten, medewerker_naam, omschrijving, aantal, eenheid, prijs")
          .eq("project_id", project.id);
        if (van) vraag = vraag.gte("datum", van);
        if (tot) vraag = vraag.lte("datum", tot);
        return vraag.order("id").range(a, b);
      });
  const n = berekenNacalculatie(rijen);
  const periode = van && tot ? (van === tot ? toonDatum(van) : `${toonDatum(van)} t/m ${toonDatum(tot)}`) : van ? `vanaf ${toonDatum(van)}` : tot ? `t/m ${toonDatum(tot)}` : "hele project";

  return (
    <div className="flex flex-1 flex-col pb-24">
      <PaginaKop titel="Nacalculatie" terug={{ href: `/projecten/${project.id}`, label: project.naam }} />
      <main className="mx-auto flex w-full max-w-xl flex-col gap-5 px-5 py-5">
        <form key={`${van}-${tot}`} className="rounded-2xl border border-gray-200 bg-white p-4">
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
              Van
              <input type="date" name="van" defaultValue={van} className={invoer} />
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
              Tot en met
              <input type="date" name="tot" defaultValue={tot} className={invoer} />
            </label>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <button type="submit" className="rounded-lg bg-merk-donker py-2.5 font-semibold text-white hover:bg-merk-licht">Berekenen</button>
            <Link href={`/projecten/${project.id}/nacalculatie`} className="rounded-lg bg-merk-zacht py-2.5 text-center font-semibold text-merk-donker">Hele project</Link>
          </div>
        </form>

        {omgekeerd || fout ? (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {omgekeerd ? "De einddatum ligt vóór de begindatum." : "De nacalculatie kon niet worden geladen. Controleer je internetverbinding en probeer het opnieuw."}
          </p>
        ) : rijen.length === 0 ? (
          <p className="py-6 text-center text-gray-500">Geen uren of materialen ({periode}).</p>
        ) : (
          <>
            <section className="rounded-2xl bg-merk-donker p-4 text-white">
              <p className="text-sm text-white/80">Totaal excl. btw · {periode}</p>
              <p className="text-3xl font-semibold">{toonBedrag(n.totaal)}</p>
              <dl className="mt-3 grid grid-cols-[1fr_auto] gap-y-1 text-sm">
                <dt>Uren ({toonDuur(n.minuten)})</dt>
                <dd className="text-right">{toonBedrag(n.totaalUren)}</dd>
                <dt>Materialen</dt>
                <dd className="text-right">{toonBedrag(n.totaalArtikelen)}</dd>
                <dt>Materieel</dt>
                <dd className="text-right">{toonBedrag(n.totaalMaterieel)}</dd>
              </dl>
            </section>
            {n.zonderPrijs > 0 && (
              <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
                Let op: {n.zonderPrijs} {n.zonderPrijs === 1 ? "regel heeft" : "regels hebben"} geen prijs en {n.zonderPrijs === 1 ? "telt" : "tellen"} mee voor € 0,00.
              </p>
            )}

            <Blok titel="Per soort werk">
              <ul className="flex flex-col gap-2">
                {n.perJob.map((j) => (
                  <li key={j.job} className="flex items-center justify-between gap-3 text-sm">
                    <span className={`rounded-full px-2.5 py-0.5 font-semibold ${JOB_KLEUR[j.job]}`}>{JOB_LABEL[j.job]}</span>
                    <span className="text-right">
                      {j.minuten > 0 && <span className="text-gray-500">{toonDuur(j.minuten)} · </span>}
                      <strong>{toonBedrag(j.bedrag)}</strong>
                    </span>
                  </li>
                ))}
              </ul>
            </Blok>
            <Groepen titel="Uren" groepen={n.uren} totaal={n.totaalUren} />
            <Groepen titel="Materialen" groepen={n.artikelen} totaal={n.totaalArtikelen} />
            <Groepen titel="Materieel" groepen={n.materieel} totaal={n.totaalMaterieel} />
            <Blok titel="Per dag">
              <ul className="divide-y divide-gray-100">
                {n.perDag.map((d) => (
                  <li key={d.datum}>
                    <Link href={`/projecten/${project.id}/nacalculatie?van=${d.datum}&tot=${d.datum}`} className="flex justify-between gap-3 py-2 text-sm hover:bg-merk-zacht">
                      <span>{toonDatum(d.datum)}</span>
                      <span>
                        {d.minuten > 0 && <span className="text-gray-500">{toonDuur(d.minuten)} · </span>}
                        <strong>{toonBedrag(d.bedrag)}</strong>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Blok>
            <p className="text-xs text-gray-500">
              Alles wat op de werkbon is gezet telt mee, ook als het al gefactureerd is. Bedragen zijn verkoopprijzen excl. btw.
            </p>
          </>
        )}
      </main>
      <MenuBalk />
    </div>
  );
}

function Groepen({ titel, groepen, totaal }: { titel: string; groepen: Groep[]; totaal: number }) {
  if (groepen.length === 0) return null;
  return (
    <Blok titel={titel}>
      <ul className="divide-y divide-gray-100 text-sm">
        {groepen.map((g) => (
          <li key={g.sleutel} className="flex justify-between gap-3 py-2">
            <span className="min-w-0">
              <span className="block font-medium break-words">{g.naam}</span>
              <span className="text-gray-500">{toonAantal(g.aantal)} {g.eenheid} × {g.prijs === null ? "geen prijs" : toonBedrag(g.prijs)}</span>
            </span>
            <span className="shrink-0">{toonBedrag(g.bedrag)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 flex justify-between border-t border-gray-300 pt-2 font-semibold">
        <span>Totaal {titel.toLowerCase()}</span>
        <span>{toonBedrag(totaal)}</span>
      </p>
    </Blok>
  );
}

function Blok({ titel, children }: { titel: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-4">
      <h2 className="mb-3 text-lg font-semibold text-merk-donker">{titel}</h2>
      {children}
    </section>
  );
}
