"use client";

import { useMemo, useState, useTransition } from "react";
import { factuurTotalen, type FactuurRegel } from "@/lib/facturen";
import { toonAantal, toonBedrag } from "@/lib/geld";
import { factuurCrediteren } from "../../acties";
import FactuurTabel from "../../FactuurTabel";

export default function CreditFormulier({
  factuurId,
  factuurnummer,
  regels,
  aantalRegistraties,
  isBetaald,
  vandaag,
}: {
  factuurId: string;
  factuurnummer: string;
  regels: FactuurRegel[];
  aantalRegistraties: number;
  isBetaald: boolean;
  vandaag: string;
}) {
  const [gekozen, setGekozen] = useState(() => new Set(regels.map((r) => r.key)));
  const [datum, setDatum] = useState(vandaag);
  const [registratiesTerug, setRegistratiesTerug] = useState(true);
  const [fout, setFout] = useState<string | null>(null);
  const [bezig, startTransition] = useTransition();

  const volledig = gekozen.size === regels.length;
  const creditRegels = useMemo(
    () => regels.filter((r) => gekozen.has(r.key)).map((r) => ({ ...r, aantal: -r.aantal })),
    [regels, gekozen],
  );
  const totalen = factuurTotalen(creditRegels);

  function wissel(key: string) {
    setGekozen((oud) => {
      const nieuw = new Set(oud);
      if (nieuw.has(key)) nieuw.delete(key);
      else nieuw.add(key);
      return nieuw;
    });
  }

  function maken() {
    const gevolg = volledig && !isBetaald
      ? `Factuur ${factuurnummer} wordt "Gecrediteerd" en hoeft niet meer betaald te worden.`
      : `De creditfactuur staat daarna op "Terug te betalen" totdat je het bedrag hebt terugbetaald of verrekend.`;
    if (!window.confirm(`Creditfactuur maken voor ${toonBedrag(totalen.incl)}?\n\n${gevolg}\n\nDe creditfactuur krijgt een eigen nummer en kan niet worden verwijderd.`)) return;
    setFout(null);
    startTransition(async () => {
      const resultaat = await factuurCrediteren(factuurId, {
        regelIds: [...gekozen],
        datum,
        registratiesTerug: volledig && registratiesTerug,
      });
      if (resultaat?.fout) setFout(resultaat.fout);
    });
  }

  return (
    <div className="flex flex-col gap-5">
      <section className="rounded-2xl border border-gray-200 bg-white p-4">
        <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
          Datum creditfactuur
          <input
            type="date"
            value={datum}
            onChange={(e) => setDatum(e.target.value)}
            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-base outline-none focus:border-merk-licht focus:ring-2 focus:ring-merk-licht/30 sm:max-w-56"
          />
        </label>
      </section>

      <section className="rounded-2xl border border-gray-200 bg-white">
        <h2 className="p-4 pb-1 text-lg font-semibold text-merk-donker">Wat crediteer je?</h2>
        <p className="px-4 pb-2 text-sm text-gray-500">Standaard de hele factuur. Vink regels uit om maar een deel te crediteren.</p>
        <ul className="divide-y divide-gray-100">
          {regels.map((r) => (
            <li key={r.key}>
              <label className="flex cursor-pointer items-center gap-3 px-4 py-2.5 hover:bg-merk-zacht">
                <input type="checkbox" checked={gekozen.has(r.key)} onChange={() => wissel(r.key)} className="h-5 w-5 shrink-0 accent-merk-donker" />
                <span className="min-w-0 flex-1 text-sm">
                  <span className="block">{r.omschrijving}</span>
                  <span className="block text-xs text-gray-500">
                    {toonAantal(r.aantal)} {r.eenheid ?? ""} × {toonBedrag(r.prijs)} · btw {r.btw}%
                  </span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </section>

      {volledig && aantalRegistraties > 0 && (
        <label className="flex items-start gap-3 rounded-2xl border border-gray-200 bg-white p-4 text-sm">
          <input type="checkbox" checked={registratiesTerug} onChange={(e) => setRegistratiesTerug(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-merk-donker" />
          <span>
            <strong>Registraties terugzetten op de werkbon</strong> ({aantalRegistraties}). Zo kun je daarna een nieuwe, correcte factuur maken.
          </span>
        </label>
      )}

      <section className="rounded-2xl border-2 border-blue-200 bg-white p-4">
        <h2 className="mb-3 text-lg font-semibold text-blue-800">Zo komt de creditfactuur eruit te zien</h2>
        {creditRegels.length === 0 ? <p className="text-sm text-gray-500">Kies minstens één regel.</p> : <FactuurTabel regels={creditRegels} totalen={totalen} />}
      </section>

      {fout && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {fout}
        </p>
      )}

      <button
        type="button"
        onClick={maken}
        disabled={bezig || creditRegels.length === 0}
        className="rounded-xl bg-blue-700 py-3.5 text-lg font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
      >
        {bezig ? "Bezig…" : `Creditfactuur maken (${toonBedrag(totalen.incl)})`}
      </button>
    </div>
  );
}
