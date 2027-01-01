"use client";

import { useMemo, useState, useTransition } from "react";
import { toonDatum } from "@/lib/datum";
import {
  factuurTotalen,
  regelsUitWerkbon,
  regelVoorOfferte,
  resterend,
  sorteerOpBlok,
  type Betaalconditie,
  type OfferteDeel,
} from "@/lib/facturen";
import { centenNaarDecimaal, leesBedrag, toonAantal, toonBedrag } from "@/lib/geld";
import { JOB_KLEUR, JOB_KORT, toonDuur, type Registratie } from "@/lib/registraties";
import { factuurUitWerkbon } from "../../../facturen/acties";
import BetaalconditieKeuze from "../../../facturen/BetaalconditieKeuze";
import FactuurTabel from "../../../facturen/FactuurTabel";

const invoerStijl =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-base outline-none focus:border-merk-licht focus:ring-2 focus:ring-merk-licht/30";

export default function FactuurConcept({
  projectId,
  projectNaam,
  registraties,
  offerteDelen,
  vandaag,
  betaaltermijn,
}: {
  projectId: string;
  projectNaam: string;
  registraties: Registratie[];
  offerteDelen: OfferteDeel[];
  vandaag: string;
  betaaltermijn: number;
}) {
  const [datum, setDatum] = useState(vandaag);
  const [betreft, setBetreft] = useState(projectNaam);
  const [betaalconditie, setBetaalconditie] = useState<Betaalconditie>("termijn");
  const [gekozen, setGekozen] = useState(() => new Set(registraties.map((r) => r.id)));
  const [bedragen, setBedragen] = useState<Record<string, string>>(() =>
    Object.fromEntries(offerteDelen.map((d) => [`${d.offerte_id}-${d.btw}`, centenNaarDecimaal(Math.max(0, resterend(d))).replace(".", ",")])),
  );
  const [fout, setFout] = useState<string | null>(null);
  const [bezig, startTransition] = useTransition();

  const gesorteerd = useMemo(
    () => [...registraties].sort((a, b) => a.datum.localeCompare(b.datum) || (a.begintijd ?? "").localeCompare(b.begintijd ?? "")),
    [registraties],
  );

  // Precies dezelfde berekening als bij opslaan (lib/facturen.ts).
  const { regels, regelFout, bedragFout } = useMemo(() => {
    const werkbon = regelsUitWerkbon(registraties.filter((r) => gekozen.has(r.id)));
    const fouten: string[] = [];
    const offerteRegels = [];
    for (const d of offerteDelen) {
      const bedrag = leesBedrag(bedragen[`${d.offerte_id}-${d.btw}`] ?? "");
      if (bedrag === undefined) {
        fouten.push(`Het bedrag bij offerte ${d.offertenummer} klopt niet.`);
        continue;
      }
      if (!bedrag) continue;
      if (bedrag > resterend(d)) fouten.push(`Bij offerte ${d.offertenummer} is nog maar ${toonBedrag(resterend(d))} te factureren.`);
      const tarieven = offerteDelen.filter((x) => x.offerte_id === d.offerte_id).length;
      offerteRegels.push(regelVoorOfferte(d, bedrag, tarieven > 1));
    }
    return { regels: sorteerOpBlok([...offerteRegels, ...werkbon.regels]), regelFout: werkbon.fout, bedragFout: fouten[0] ?? null };
  }, [registraties, gekozen, offerteDelen, bedragen]);

  const totalen = factuurTotalen(regels);
  const melding = regelFout ?? bedragFout;

  function wissel(id: string) {
    setGekozen((oud) => {
      const nieuw = new Set(oud);
      if (nieuw.has(id)) nieuw.delete(id);
      else nieuw.add(id);
      return nieuw;
    });
  }

  function opslaan() {
    if (!window.confirm(`Factuur definitief opslaan voor ${toonBedrag(totalen.incl)} incl. btw?\n\nDe factuur krijgt een vast nummer en kan daarna niet meer worden gewijzigd of verwijderd. De gekozen registraties gaan van de werkbon af.`)) return;
    setFout(null);
    startTransition(async () => {
      const resultaat = await factuurUitWerkbon(projectId, {
        datum,
        betreft,
        betaalconditie,
        registratieIds: [...gekozen],
        offerteBedragen: offerteDelen.map((d) => ({ offerte_id: d.offerte_id, btw: d.btw, bedrag: bedragen[`${d.offerte_id}-${d.btw}`] ?? "" })),
      });
      if (resultaat?.fout) setFout(resultaat.fout);
    });
  }

  return (
    <div className="flex flex-col gap-5">
      <section className="grid grid-cols-1 gap-3 rounded-2xl border border-gray-200 bg-white p-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
          Factuurdatum
          <input type="date" value={datum} onChange={(e) => setDatum(e.target.value)} className={invoerStijl} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
          Betreft
          <input value={betreft} onChange={(e) => setBetreft(e.target.value)} className={invoerStijl} />
        </label>
        <BetaalconditieKeuze waarde={betaalconditie} onKies={setBetaalconditie} betaaltermijn={betaaltermijn} />
      </section>

      {offerteDelen.length > 0 && (
        <section className="rounded-2xl border border-gray-200 bg-white p-4">
          <h2 className="mb-1 text-lg font-semibold text-merk-donker">Volgens offerte</h2>
          <p className="mb-3 text-sm text-gray-500">
            Vul in welk deel je nu factureert. Standaard staat het hele restant ingevuld; voor een termijn vul je een lager bedrag in, of 0 om niets te factureren.
          </p>
          <ul className="flex flex-col gap-3">
            {offerteDelen.map((d) => {
              const k = `${d.offerte_id}-${d.btw}`;
              return (
                <li key={k} className="rounded-xl bg-merk-zacht p-3 text-sm">
                  <p className="font-medium">
                    Offerte {d.offertenummer} · {d.btw}% btw
                  </p>
                  <p className="text-gray-600">
                    Totaal {toonBedrag(d.totaal)} · al gefactureerd {toonBedrag(d.gefactureerd)} · restant <strong>{toonBedrag(resterend(d))}</strong>
                  </p>
                  <label className="mt-2 flex items-center gap-2">
                    <span className="shrink-0">Nu factureren (€ excl.)</span>
                    <input
                      inputMode="decimal"
                      value={bedragen[k] ?? ""}
                      onChange={(e) => setBedragen({ ...bedragen, [k]: e.target.value })}
                      className={`${invoerStijl} max-w-40`}
                    />
                  </label>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="rounded-2xl border border-gray-200 bg-white">
        <h2 className="p-4 pb-1 text-lg font-semibold text-merk-donker">Werkbon</h2>
        {gesorteerd.length === 0 ? (
          <p className="px-4 pb-4 text-sm text-gray-500">Er staat niets open op de werkbon.</p>
        ) : (
          <>
            <p className="px-4 pb-2 text-sm text-gray-500">
              Vink uit wat (nog) niet op deze factuur moet; dat blijft op de werkbon staan. Registraties met job Aanleg komen niet op de factuur (vallen onder de offerte), maar gaan wel van de werkbon af.
            </p>
            <ul className="divide-y divide-gray-100">
              {gesorteerd.map((r) => (
                <li key={r.id}>
                  <label className="flex cursor-pointer items-center gap-3 px-4 py-2.5 hover:bg-merk-zacht">
                    <input type="checkbox" checked={gekozen.has(r.id)} onChange={() => wissel(r.id)} className="h-5 w-5 shrink-0 accent-merk-donker" />
                    <span className="min-w-0 flex-1 text-sm">
                      <span className="block truncate font-medium">
                        {r.soort === "werkuren"
                          ? `${r.omschrijving} · ${toonDuur(r.minuten ?? 0)}`
                          : `${toonAantal(Math.round(Number(r.aantal) * 1000))} ${r.eenheid} ${r.omschrijving}`}
                        {r.medewerker_naam && ` · ${r.medewerker_naam}`}
                      </span>
                      <span className="block text-xs text-gray-500">{toonDatum(r.datum)}</span>
                    </span>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${JOB_KLEUR[r.job]}`}>{JOB_KORT[r.job]}</span>
                  </label>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <section className="rounded-2xl border-2 border-merk-donker/30 bg-white p-4">
        <h2 className="mb-3 text-lg font-semibold text-merk-donker">Zo komt de factuur eruit te zien</h2>
        {regels.length === 0 ? (
          <p className="text-sm text-gray-500">Nog niets om te factureren.</p>
        ) : (
          <FactuurTabel regels={regels} totalen={totalen} />
        )}
      </section>

      {(melding || fout) && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {fout ?? melding}
        </p>
      )}

      <button
        type="button"
        onClick={opslaan}
        disabled={bezig || regels.length === 0 || Boolean(melding)}
        className="rounded-xl bg-merk-donker py-3.5 text-lg font-semibold text-white hover:bg-merk-licht disabled:opacity-50"
      >
        {bezig ? "Bezig met opslaan…" : `Factuur opslaan (${toonBedrag(totalen.incl)})`}
      </button>
    </div>
  );
}
