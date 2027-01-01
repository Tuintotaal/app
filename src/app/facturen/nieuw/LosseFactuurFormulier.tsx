"use client";

import { useMemo, useState, useTransition } from "react";
import {
  controleerOfferteRestant,
  factuurTotalen,
  regelsUitInvoer,
  resterend,
  type Betaalconditie,
  type LosseRegelInvoer,
  type OfferteDeel,
} from "@/lib/facturen";
import { toonBedrag } from "@/lib/geld";
import { EENHEDEN } from "@/lib/prijzen";
import { losseFactuurOpslaan } from "../acties";
import BetaalconditieKeuze from "../BetaalconditieKeuze";
import FactuurTabel from "../FactuurTabel";

const invoer =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-base outline-none focus:border-merk-licht focus:ring-2 focus:ring-merk-licht/30";

const nieuweRegel = (): LosseRegelInvoer => ({
  key: crypto.randomUUID(),
  omschrijving: "",
  aantal: "1",
  eenheid: "",
  prijs: "",
  btw: 21,
  offerte_id: "",
});

export default function LosseFactuurFormulier({
  projectId,
  klantId,
  standaardBetreft,
  offerteDelen,
  vandaag,
  betaaltermijn,
}: {
  projectId: string | null;
  klantId: string | null;
  standaardBetreft: string;
  offerteDelen: OfferteDeel[];
  vandaag: string;
  betaaltermijn: number;
}) {
  const [datum, setDatum] = useState(vandaag);
  const [betreft, setBetreft] = useState(standaardBetreft);
  const [betaalconditie, setBetaalconditie] = useState<Betaalconditie>("termijn");
  const [inclBtw, setInclBtw] = useState(false);
  const [regelInvoer, setRegelInvoer] = useState<LosseRegelInvoer[]>([nieuweRegel()]);
  const [fout, setFout] = useState<string | null>(null);
  const [bezig, startTransition] = useTransition();

  const offertes = [...new Map(offerteDelen.map((d) => [d.offerte_id, d.offertenummer])).entries()];

  const { regels, melding } = useMemo(() => {
    const uitkomst = regelsUitInvoer(regelInvoer, inclBtw);
    return { regels: uitkomst.regels, melding: uitkomst.fout ?? controleerOfferteRestant(uitkomst.regels, offerteDelen) };
  }, [regelInvoer, inclBtw, offerteDelen]);
  const totalen = factuurTotalen(regels);
  const compleet = regels.length === regelInvoer.length && !melding;

  const wijzig = (key: string, veranderd: Partial<LosseRegelInvoer>) =>
    setRegelInvoer((lijst) => lijst.map((r) => (r.key === key ? { ...r, ...veranderd } : r)));

  function opslaan() {
    if (!window.confirm(`Factuur definitief opslaan voor ${toonBedrag(totalen.incl)} incl. btw?\n\nDe factuur krijgt een vast nummer en kan daarna niet meer worden gewijzigd of verwijderd.`)) return;
    setFout(null);
    startTransition(async () => {
      const resultaat = await losseFactuurOpslaan({ projectId, klantId, datum, betreft, betaalconditie, inclBtw, regels: regelInvoer });
      if (resultaat?.fout) setFout(resultaat.fout);
    });
  }

  return (
    <div className="flex flex-col gap-5">
      <section className="grid grid-cols-1 gap-3 rounded-2xl border border-gray-200 bg-white p-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
          Factuurdatum
          <input type="date" value={datum} onChange={(e) => setDatum(e.target.value)} className={invoer} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
          Betreft
          <input value={betreft} onChange={(e) => setBetreft(e.target.value)} placeholder="Bijvoorbeeld: Startnota aanleg tuin" className={invoer} />
        </label>
        <BetaalconditieKeuze waarde={betaalconditie} onKies={setBetaalconditie} betaaltermijn={betaaltermijn} />
      </section>

      <section className="flex flex-col gap-2 rounded-2xl border border-gray-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm font-medium text-gray-700">Ik typ de bedragen</span>
          <div className="inline-flex rounded-full bg-gray-100 p-0.5 text-sm">
            {[false, true].map((incl) => (
              <button
                key={String(incl)}
                type="button"
                onClick={() => setInclBtw(incl)}
                aria-pressed={inclBtw === incl}
                className={`rounded-full px-3 py-1 font-medium ${inclBtw === incl ? "bg-merk-donker text-white" : "text-gray-600"}`}
              >
                {incl ? "incl. btw" : "excl. btw"}
              </button>
            ))}
          </div>
        </div>
        {inclBtw && (
          <p className="rounded-lg bg-merk-zacht px-3 py-2 text-sm text-merk-donker">
            De app rekent de bedragen terug naar excl. btw en telt de btw er daarna weer bij. Zo betaalt de klant precies het bedrag dat je typt, en klopt de btw.
          </p>
        )}
      </section>

      <section className="flex flex-col gap-3">
        {regelInvoer.map((r, i) => (
          <div key={r.key} className="flex flex-col gap-2 rounded-2xl border border-gray-200 bg-white p-3">
            <div className="flex items-start gap-2">
              <input
                value={r.omschrijving}
                onChange={(e) => wijzig(r.key, { omschrijving: e.target.value })}
                placeholder={i === 0 ? "Bijvoorbeeld: Startnota aanleg tuin" : "Omschrijving"}
                aria-label="Omschrijving"
                className={invoer}
              />
              {regelInvoer.length > 1 && (
                <button
                  type="button"
                  onClick={() => setRegelInvoer((l) => l.filter((x) => x.key !== r.key))}
                  aria-label="Regel verwijderen"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-gray-500 hover:bg-red-50 hover:text-red-700"
                >
                  ✕
                </button>
              )}
            </div>
            <div className="grid grid-cols-[4rem_5rem_1fr_4.5rem] gap-2">
              <label className="flex flex-col text-xs text-gray-500">
                Aantal
                <input inputMode="decimal" value={r.aantal} onChange={(e) => wijzig(r.key, { aantal: e.target.value })} className={invoer} />
              </label>
              <label className="flex flex-col text-xs text-gray-500">
                Eenheid
                <input list="eenheden-factuur" value={r.eenheid} onChange={(e) => wijzig(r.key, { eenheid: e.target.value })} className={invoer} />
              </label>
              <label className="flex flex-col text-xs text-gray-500">
                Prijs (€ {inclBtw ? "incl." : "excl."})
                <input inputMode="decimal" value={r.prijs} onChange={(e) => wijzig(r.key, { prijs: e.target.value })} className={invoer} />
              </label>
              <label className="flex flex-col text-xs text-gray-500">
                Btw
                <select value={r.btw} onChange={(e) => wijzig(r.key, { btw: Number(e.target.value) })} className={invoer}>
                  {[21, 9, 0].map((t) => (
                    <option key={t} value={t}>{t}%</option>
                  ))}
                </select>
              </label>
            </div>
            {offertes.length > 0 && (
              <label className="flex flex-wrap items-center gap-2 text-xs text-gray-600">
                Hoort bij offerte (termijn):
                <select value={r.offerte_id} onChange={(e) => wijzig(r.key, { offerte_id: e.target.value })} className="rounded border border-gray-300 px-2 py-1 text-sm">
                  <option value="">Nee</option>
                  {offertes.map(([id, nummer]) => (
                    <option key={id} value={id}>{nummer}</option>
                  ))}
                </select>
                {r.offerte_id && (
                  <span>
                    restant {r.btw}%:{" "}
                    {(() => {
                      const deel = offerteDelen.find((d) => d.offerte_id === r.offerte_id && d.btw === r.btw);
                      return deel ? toonBedrag(resterend(deel)) : "geen deel met dit tarief";
                    })()}
                  </span>
                )}
              </label>
            )}
          </div>
        ))}
        <button
          type="button"
          onClick={() => setRegelInvoer((l) => [...l, nieuweRegel()])}
          className="rounded-2xl border-2 border-dashed border-merk-donker py-2.5 font-semibold text-merk-donker hover:bg-merk-zacht"
        >
          + Regel
        </button>
        <datalist id="eenheden-factuur">
          {EENHEDEN.map((e) => (
            <option key={e} value={e} />
          ))}
        </datalist>
      </section>

      <section className="rounded-2xl border-2 border-merk-donker/30 bg-white p-4">
        <h2 className="mb-3 text-lg font-semibold text-merk-donker">Zo komt de factuur eruit te zien</h2>
        {regels.length === 0 ? <p className="text-sm text-gray-500">Vul een regel in.</p> : <FactuurTabel regels={regels} totalen={totalen} />}
      </section>

      {(fout || (melding && regelInvoer.some((r) => r.prijs))) && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {fout ?? melding}
        </p>
      )}

      <button
        type="button"
        onClick={opslaan}
        disabled={bezig || !compleet}
        className="rounded-xl bg-merk-donker py-3.5 text-lg font-semibold text-white hover:bg-merk-licht disabled:opacity-50"
      >
        {bezig ? "Bezig met opslaan…" : `Factuur opslaan (${toonBedrag(totalen.incl)})`}
      </button>
    </div>
  );
}
