"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { centenNaarDecimaal, decimaalNaarCenten, toonBedrag } from "@/lib/geld";
import {
  berekenTotalen,
  STANDAARD_VERBORGEN_SOORTEN,
  STATUS_KLEUR,
  STATUS_LABEL,
  type KopInvoer,
  type OfferteStatus,
  type OnderdeelInvoer,
  type RegelInvoer,
  type TuindeelInvoer,
} from "@/lib/offertes";
import { BTW_TARIEVEN, EENHEDEN, huidigZinnetje, ZINNETJES, zetZinnetje, type Prijsgroep, type Prijsitem } from "@/lib/prijzen";
import { offerteKopieren, offerteOpslaan, offerteStatusZetten } from "../acties";
import ArtikelKiezer from "@/components/ArtikelKiezer";
import type { OffertePdfGegevens } from "./pdf/OffertePdf";
import PdfKnoppen, { logoBreedUrl } from "@/components/PdfKnoppen";

const nieuweKey = () => crypto.randomUUID();

const veld =
  "w-full rounded-lg border border-gray-300 bg-white px-2.5 py-2 text-base outline-none focus:border-merk-licht focus:ring-2 focus:ring-merk-licht/30 disabled:border-transparent disabled:bg-transparent disabled:px-0 disabled:text-gray-900";

// Verplaatst een element in een lijst een plek omhoog (-1) of omlaag (+1).
function verplaats<T>(lijst: T[], index: number, richting: -1 | 1): T[] {
  const doel = index + richting;
  if (doel < 0 || doel >= lijst.length) return lijst;
  const kopie = [...lijst];
  [kopie[index], kopie[doel]] = [kopie[doel], kopie[index]];
  return kopie;
}

export default function OfferteBewerker({
  offerteId,
  status,
  beginKop,
  beginTuindelen,
  groepen,
  artikelen,
  pdf,
}: {
  offerteId: string;
  status: OfferteStatus;
  beginKop: KopInvoer;
  beginTuindelen: TuindeelInvoer[];
  groepen: Prijsgroep[];
  artikelen: Prijsitem[];
  pdf: { basis: Omit<OffertePdfGegevens, "kop" | "tuindelen" | "logoUrl">; bestandsnaam: string; email: string | null };
}) {
  const alleenLezen = status !== "concept";
  const router = useRouter();
  const [kop, setKop] = useState(beginKop);
  const [tuindelen, setTuindelen] = useState(beginTuindelen);
  const [opgeslagen, setOpgeslagen] = useState(() => JSON.stringify([beginKop, beginTuindelen]));
  const [kiezerVoor, setKiezerVoor] = useState<{ td: string; od: string } | null>(null);
  const [melding, setMelding] = useState<{ soort: "fout" | "gelukt"; tekst: string } | null>(null);
  const [bezig, startTransition] = useTransition();

  const totalen = useMemo(() => berekenTotalen(tuindelen), [tuindelen]);
  const gewijzigd = JSON.stringify([kop, tuindelen]) !== opgeslagen;

  // Waarschuwen bij weggaan met niet-opgeslagen wijzigingen.
  useEffect(() => {
    if (!gewijzigd) return;
    const waarschuw = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", waarschuw);
    return () => window.removeEventListener("beforeunload", waarschuw);
  }, [gewijzigd]);

  // ---------- Wijzigen van de structuur ----------

  const wijzigTuindeel = (key: string, f: (td: TuindeelInvoer) => TuindeelInvoer) =>
    setTuindelen((lijst) => lijst.map((td) => (td.key === key ? f(td) : td)));

  const wijzigOnderdeel = (tdKey: string, odKey: string, f: (od: OnderdeelInvoer) => OnderdeelInvoer) =>
    wijzigTuindeel(tdKey, (td) => ({ ...td, onderdelen: td.onderdelen.map((od) => (od.key === odKey ? f(od) : od)) }));

  const wijzigRegel = (tdKey: string, odKey: string, rKey: string, f: (r: RegelInvoer) => RegelInvoer) =>
    wijzigOnderdeel(tdKey, odKey, (od) => ({ ...od, regels: od.regels.map((r) => (r.key === rKey ? f(r) : r)) }));

  function tuindeelToevoegen() {
    setTuindelen((lijst) => [
      ...lijst,
      { key: nieuweKey(), naam: lijst.length === 0 ? "Achtertuin" : "", onderdelen: [{ key: nieuweKey(), naam: "", regels: [] }] },
    ]);
  }

  function onderdeelToevoegen(tdKey: string) {
    wijzigTuindeel(tdKey, (td) => ({ ...td, onderdelen: [...td.onderdelen, { key: nieuweKey(), naam: "", regels: [] }] }));
  }

  function regelToevoegen(tdKey: string, odKey: string, regel: Partial<RegelInvoer> = {}) {
    wijzigOnderdeel(tdKey, odKey, (od) => ({
      ...od,
      regels: [
        ...od.regels,
        {
          key: nieuweKey(),
          prijsitem_id: null,
          code: null,
          omschrijving: "",
          aantal: "1",
          eenheid: "stuk",
          prijs: "",
          btw: 21,
          naarPrijslijstGroep: null,
          tonen: true,
          soort: "regel",
          ...regel,
        },
      ],
    }));
  }

  function artikelGekozen(artikel: Prijsitem) {
    if (!kiezerVoor) return;
    const groep = groepen.find((g) => g.id === artikel.groep_id);
    regelToevoegen(kiezerVoor.td, kiezerVoor.od, {
      prijsitem_id: artikel.id,
      code: artikel.code,
      // Standaard zinnetje van de groep ervoor, bijv. "Leveren en plaatsen Douglas paal 150x150".
      omschrijving: groep?.standaard_zin ? zetZinnetje(artikel.naam, groep.standaard_zin) : artikel.naam,
      eenheid: artikel.eenheid,
      prijs: centenNaarDecimaal(decimaalNaarCenten(artikel.verkoopprijs) ?? 0).replace(".", ","),
      btw: artikel.btw,
      // Uren en afvoer standaard niet op de offerte (tellen wel mee in de prijs).
      tonen: !STANDAARD_VERBORGEN_SOORTEN.includes(groep?.soort ?? ""),
    });
    setKiezerVoor(null);
  }

  function opslaan() {
    setMelding(null);
    startTransition(async () => {
      const resultaat = await offerteOpslaan(offerteId, kop, tuindelen);
      if (resultaat.fout) {
        setMelding({ soort: "fout", tekst: resultaat.fout });
      } else {
        // Regels die aan de prijslijst zijn toegevoegd, hoeven dat niet nog een keer.
        const schoon = tuindelen.map((td) => ({
          ...td,
          onderdelen: td.onderdelen.map((od) => ({
            ...od,
            regels: od.regels.map((r) => ({ ...r, naarPrijslijstGroep: null })),
          })),
        }));
        setTuindelen(schoon);
        setOpgeslagen(JSON.stringify([kop, schoon]));
        setMelding({ soort: "gelukt", tekst: resultaat.gelukt ?? "Opgeslagen." });
      }
    });
  }

  function zetStatus(nieuw: OfferteStatus, vraag?: string) {
    if (vraag && !window.confirm(vraag)) return;
    setMelding(null);
    startTransition(async () => {
      const resultaat = await offerteStatusZetten(offerteId, nieuw);
      if (resultaat.fout) setMelding({ soort: "fout", tekst: resultaat.fout });
      else router.refresh();
    });
  }

  function nieuweVersie() {
    if (!window.confirm("Een kopie van deze offerte maken als nieuw concept? Deze offerte blijft bewaard.")) return;
    startTransition(async () => {
      const resultaat = await offerteKopieren(offerteId);
      if (resultaat?.fout) setMelding({ soort: "fout", tekst: resultaat.fout });
    });
  }

  // ---------- Weergave ----------

  const statusKnop =
    "rounded-lg px-3 py-2 text-sm font-semibold disabled:opacity-50";

  return (
    <div className="flex flex-col gap-5">
      {/* Status */}
      <section className="flex flex-col gap-3 rounded-2xl border border-gray-200 bg-white p-4">
        <p className="flex items-center gap-2 text-sm">
          Status:
          <span className={`rounded-full px-2.5 py-0.5 font-semibold ${STATUS_KLEUR[status]}`}>{STATUS_LABEL[status]}</span>
        </p>
        <div className="flex flex-wrap gap-2">
          {status === "concept" && (
            <button
              type="button"
              disabled={bezig || gewijzigd || tuindelen.length === 0}
              onClick={() => zetStatus("verstuurd", "Markeren als verstuurd? Daarna kun je deze offerte niet meer wijzigen (wel een nieuwe versie maken).")}
              className={`${statusKnop} bg-merk-donker text-white hover:bg-merk-licht`}
            >
              Markeer als verstuurd
            </button>
          )}
          {status === "verstuurd" && (
            <>
              <button type="button" disabled={bezig} onClick={() => zetStatus("akkoord")} className={`${statusKnop} bg-merk-donker text-white hover:bg-merk-licht`}>
                Klant akkoord
              </button>
              <button type="button" disabled={bezig} onClick={() => zetStatus("afgewezen")} className={`${statusKnop} border border-red-300 text-red-700 hover:bg-red-50`}>
                Afgewezen
              </button>
              <button
                type="button"
                disabled={bezig}
                onClick={() => zetStatus("concept", "Terug naar concept? Let op: de klant heeft mogelijk al een eerdere versie ontvangen. Een nieuwe versie maken is vaak beter.")}
                className={`${statusKnop} border border-gray-300 text-gray-700 hover:bg-gray-50`}
              >
                Terug naar concept
              </button>
            </>
          )}
          {(status === "akkoord" || status === "afgewezen") && (
            <button type="button" disabled={bezig} onClick={() => zetStatus("verstuurd")} className={`${statusKnop} border border-gray-300 text-gray-700 hover:bg-gray-50`}>
              Terug naar verstuurd
            </button>
          )}
          {status !== "concept" && (
            <button type="button" disabled={bezig} onClick={nieuweVersie} className={`${statusKnop} border border-merk-donker text-merk-donker hover:bg-merk-zacht`}>
              Nieuwe versie maken
            </button>
          )}
        </div>
        {status === "concept" && gewijzigd && (
          <p className="text-xs text-gray-500">Sla eerst je wijzigingen op voordat je een PDF maakt of de offerte als verstuurd markeert.</p>
        )}
        <PdfKnoppen
          maakPdf={async () => {
            const [{ pdf: maak }, { default: OffertePdf }] = await Promise.all([
              import("@react-pdf/renderer"),
              import("./pdf/OffertePdf"),
            ]);
            return maak(<OffertePdf gegevens={{ ...pdf.basis, kop, tuindelen, logoUrl: logoBreedUrl() }} />).toBlob();
          }}
          bestandsnaam={pdf.bestandsnaam}
          versie={opgeslagen}
          email={pdf.email}
          uitgeschakeld={gewijzigd || tuindelen.length === 0}
        />
        {alleenLezen && melding?.soort === "fout" && (
          <p role="alert" className="text-sm text-red-700">{melding.tekst}</p>
        )}
      </section>

      {/* Kop van de offerte */}
      <section className="rounded-2xl border border-gray-200 bg-white p-4">
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
            Datum
            <input type="date" value={kop.datum} disabled={alleenLezen} onChange={(e) => setKop({ ...kop, datum: e.target.value })} className={veld} />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
            Geldig tot
            <input type="date" value={kop.geldig_tot} disabled={alleenLezen} onChange={(e) => setKop({ ...kop, geldig_tot: e.target.value })} className={veld} />
          </label>
        </div>
        <details className="mt-3">
          <summary className="cursor-pointer text-sm font-medium text-merk-donker">Teksten boven en onder de offerte</summary>
          <label className="mt-3 flex flex-col gap-1 text-sm font-medium text-gray-700">
            Inleiding
            <textarea rows={3} value={kop.inleiding} disabled={alleenLezen} onChange={(e) => setKop({ ...kop, inleiding: e.target.value })} className={veld} />
          </label>
          <label className="mt-3 flex flex-col gap-1 text-sm font-medium text-gray-700">
            Afsluiting
            <textarea rows={3} value={kop.afsluiting} disabled={alleenLezen} onChange={(e) => setKop({ ...kop, afsluiting: e.target.value })} className={veld} />
          </label>
        </details>
      </section>

      {tuindelen.length === 0 && (
        <p className="rounded-2xl border border-dashed border-gray-300 p-6 text-center text-gray-500">
          {alleenLezen ? "Deze offerte heeft geen regels." : "Begin met een tuindeel, bijvoorbeeld Achtertuin."}
        </p>
      )}

      {tuindelen.map((td, ti) => (
        <section key={td.key} className="rounded-2xl border-2 border-merk-donker/20 bg-white">
          <div className="flex items-center gap-2 rounded-t-2xl bg-merk-zacht p-3">
            <input
              value={td.naam}
              disabled={alleenLezen}
              onChange={(e) => wijzigTuindeel(td.key, (x) => ({ ...x, naam: e.target.value }))}
              placeholder="Naam tuindeel, bijv. Achtertuin"
              aria-label="Naam tuindeel"
              className={`${veld} text-lg font-semibold text-merk-donker`}
            />
            {!alleenLezen && (
              <Knoppen
                omhoog={ti > 0 ? () => setTuindelen((l) => verplaats(l, ti, -1)) : undefined}
                omlaag={ti < tuindelen.length - 1 ? () => setTuindelen((l) => verplaats(l, ti, 1)) : undefined}
                weg={() => {
                  if (td.onderdelen.some((od) => od.regels.length) && !window.confirm(`Tuindeel "${td.naam || "zonder naam"}" met alle regels verwijderen?`)) return;
                  setTuindelen((l) => l.filter((x) => x.key !== td.key));
                }}
                wat="tuindeel"
              />
            )}
          </div>

          <div className="flex flex-col gap-4 p-3">
            {td.onderdelen.map((od, oi) => (
              <div key={od.key} className="rounded-xl border border-gray-200">
                <div className="flex items-center gap-2 border-b border-gray-100 p-2">
                  <input
                    value={od.naam}
                    disabled={alleenLezen}
                    onChange={(e) => wijzigOnderdeel(td.key, od.key, (x) => ({ ...x, naam: e.target.value }))}
                    placeholder="Onderdeel, bijv. Grondwerk"
                    aria-label="Naam onderdeel"
                    className={`${veld} font-semibold`}
                  />
                  {!alleenLezen && (
                    <Knoppen
                      omhoog={oi > 0 ? () => wijzigTuindeel(td.key, (x) => ({ ...x, onderdelen: verplaats(x.onderdelen, oi, -1) })) : undefined}
                      omlaag={oi < td.onderdelen.length - 1 ? () => wijzigTuindeel(td.key, (x) => ({ ...x, onderdelen: verplaats(x.onderdelen, oi, 1) })) : undefined}
                      weg={() => {
                        if (od.regels.length && !window.confirm(`Onderdeel "${od.naam || "zonder naam"}" met ${od.regels.length} regel(s) verwijderen?`)) return;
                        wijzigTuindeel(td.key, (x) => ({ ...x, onderdelen: x.onderdelen.filter((y) => y.key !== od.key) }));
                      }}
                      wat="onderdeel"
                    />
                  )}
                </div>

                <ul className="divide-y divide-gray-100">
                  {od.regels.map((r, ri) => (
                    <RegelRegel
                      key={r.key}
                      regel={r}
                      bedrag={totalen.regel.get(r.key) ?? null}
                      groepen={groepen}
                      alleenLezen={alleenLezen}
                      onWijzig={(f) => wijzigRegel(td.key, od.key, r.key, f)}
                      omhoog={ri > 0 ? () => wijzigOnderdeel(td.key, od.key, (x) => ({ ...x, regels: verplaats(x.regels, ri, -1) })) : undefined}
                      omlaag={ri < od.regels.length - 1 ? () => wijzigOnderdeel(td.key, od.key, (x) => ({ ...x, regels: verplaats(x.regels, ri, 1) })) : undefined}
                      weg={() => wijzigOnderdeel(td.key, od.key, (x) => ({ ...x, regels: x.regels.filter((y) => y.key !== r.key) }))}
                    />
                  ))}
                </ul>

                {!alleenLezen && (
                  <div className="grid grid-cols-3 gap-2 p-2">
                    <button type="button" onClick={() => setKiezerVoor({ td: td.key, od: od.key })} className="rounded-lg bg-merk-donker py-2 text-sm font-semibold text-white hover:bg-merk-licht">
                      + Uit prijslijst
                    </button>
                    <button type="button" onClick={() => regelToevoegen(td.key, od.key)} className="rounded-lg border border-merk-donker py-2 text-sm font-semibold text-merk-donker hover:bg-merk-zacht">
                      + Handmatig
                    </button>
                    <button
                      type="button"
                      onClick={() => regelToevoegen(td.key, od.key, { soort: "tekst", aantal: "0", prijs: "0", eenheid: "" })}
                      className="rounded-lg border border-dashed border-merk-donker py-2 text-sm font-semibold text-merk-donker hover:bg-merk-zacht"
                    >
                      + Tekstregel
                    </button>
                  </div>
                )}

                <div className="flex justify-between border-t border-gray-100 px-3 py-2 text-sm">
                  <span className="text-gray-600">Subtotaal {od.naam || "onderdeel"}</span>
                  <span className="font-semibold">{toonBedrag(totalen.onderdeel.get(od.key) ?? 0)}</span>
                </div>
              </div>
            ))}

            {!alleenLezen && (
              <button type="button" onClick={() => onderdeelToevoegen(td.key)} className="rounded-xl border border-dashed border-merk-licht py-2.5 text-sm font-semibold text-merk-donker hover:bg-merk-zacht">
                + Onderdeel
              </button>
            )}
          </div>

          <div className="flex justify-between rounded-b-2xl bg-merk-zacht px-4 py-3 font-semibold text-merk-donker">
            <span>Totaal {td.naam || "tuindeel"} excl. btw</span>
            <span>{toonBedrag(totalen.tuindeel.get(td.key) ?? 0)}</span>
          </div>
        </section>
      ))}

      {!alleenLezen && (
        <button type="button" onClick={tuindeelToevoegen} className="rounded-2xl border-2 border-dashed border-merk-donker py-3 font-semibold text-merk-donker hover:bg-merk-zacht">
          + Tuindeel
        </button>
      )}

      {/* Totalen */}
      {tuindelen.length > 0 && (
        <section className="rounded-2xl border border-gray-200 bg-white p-4 text-sm">
          <h2 className="mb-2 text-lg font-semibold text-merk-donker">Totaal</h2>
          <dl className="grid grid-cols-[1fr_auto] gap-y-1">
            {tuindelen.length > 1 &&
              tuindelen.map((td) => (
                <div key={td.key} className="contents text-gray-600">
                  <dt>{td.naam || "Tuindeel"}</dt>
                  <dd className="text-right">{toonBedrag(totalen.tuindeel.get(td.key) ?? 0)}</dd>
                </div>
              ))}
            <dt className="border-t border-gray-200 pt-1 font-medium">Totaal excl. btw</dt>
            <dd className="border-t border-gray-200 pt-1 text-right font-medium">{toonBedrag(totalen.excl)}</dd>
            {totalen.btw.map((b) => (
              <div key={b.tarief} className="contents text-gray-600">
                <dt>
                  {b.tarief}% btw over {toonBedrag(b.grondslag)}
                </dt>
                <dd className="text-right">{toonBedrag(b.btw)}</dd>
              </div>
            ))}
            <dt className="border-t border-gray-200 pt-1 text-base font-semibold text-merk-donker">Totaal incl. btw</dt>
            <dd className="border-t border-gray-200 pt-1 text-right text-base font-semibold text-merk-donker">{toonBedrag(totalen.incl)}</dd>
          </dl>
          {totalen.onvolledig && (
            <p className="mt-2 text-xs text-amber-700">Let op: sommige regels hebben nog geen geldig aantal of prijs en tellen niet mee.</p>
          )}
        </section>
      )}

      {/* Opslaan-balk */}
      {!alleenLezen && (
        <div className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-20 flex items-center gap-3 rounded-2xl bg-white p-3 shadow-lg ring-1 ring-gray-200">
          <div className="min-w-0 flex-1 text-sm">
            {melding ? (
              <p role={melding.soort === "fout" ? "alert" : "status"} className={melding.soort === "fout" ? "text-red-700" : "text-merk-donker"}>
                {melding.tekst}
              </p>
            ) : (
              <p className="text-gray-600">
                {gewijzigd ? "Niet-opgeslagen wijzigingen" : "Alles opgeslagen"} · <strong>{toonBedrag(totalen.incl)}</strong> incl.
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={opslaan}
            disabled={bezig || !gewijzigd}
            className="shrink-0 rounded-lg bg-merk-donker px-5 py-2.5 font-semibold text-white hover:bg-merk-licht disabled:opacity-50"
          >
            {bezig ? "Opslaan…" : "Opslaan"}
          </button>
        </div>
      )}

      <datalist id="eenheden">
        {EENHEDEN.map((e) => (
          <option key={e} value={e} />
        ))}
      </datalist>

      {kiezerVoor && (
        <ArtikelKiezer groepen={groepen} artikelen={artikelen} onKies={artikelGekozen} onSluit={() => setKiezerVoor(null)} />
      )}
    </div>
  );
}

function RegelRegel({
  regel: r,
  bedrag,
  groepen,
  alleenLezen,
  onWijzig,
  omhoog,
  omlaag,
  weg,
}: {
  regel: RegelInvoer;
  bedrag: number | null;
  groepen: Prijsgroep[];
  alleenLezen: boolean;
  onWijzig: (f: (r: RegelInvoer) => RegelInvoer) => void;
  omhoog?: () => void;
  omlaag?: () => void;
  weg: () => void;
}) {
  const handmatig = !r.prijsitem_id;

  // Tekstregel: alleen uitleg op de offerte, zonder aantal en prijs.
  if (r.soort === "tekst") {
    return (
      <li className="flex flex-col gap-1 bg-gray-50/60 p-2">
        <div className="flex items-start gap-2">
          <span className="pt-2 text-gray-400" aria-hidden>–</span>
          <textarea
            rows={1}
            value={r.omschrijving}
            disabled={alleenLezen}
            onChange={(e) => onWijzig((x) => ({ ...x, omschrijving: e.target.value }))}
            placeholder="Uitleg voor de klant, bijv. Afmeting 3 x 7 m, hoogte ca. 2,60 m"
            aria-label="Tekstregel"
            className={`${veld} field-sizing-content min-h-10 resize-none italic`}
          />
          {!alleenLezen && <Knoppen omhoog={omhoog} omlaag={omlaag} weg={weg} wat="tekstregel" klein />}
        </div>
        <p className="pl-5 text-xs text-gray-500">Tekstregel: alleen uitleg op de offerte, zonder aantal of prijs.</p>
      </li>
    );
  }

  return (
    <li className={`flex flex-col gap-2 p-2 ${r.tonen ? "" : "bg-gray-50"}`}>
      <div className="flex items-start gap-2">
        <textarea
          rows={1}
          value={r.omschrijving}
          disabled={alleenLezen}
          onChange={(e) => onWijzig((x) => ({ ...x, omschrijving: e.target.value }))}
          placeholder="Omschrijving, bijv. Leveren en aanbrengen …"
          aria-label="Omschrijving"
          className={`${veld} field-sizing-content min-h-10 resize-none ${r.tonen ? "" : "text-gray-500"}`}
        />
        {!alleenLezen && <Knoppen omhoog={omhoog} omlaag={omlaag} weg={weg} wat="regel" klein />}
      </div>

      <div className="grid grid-cols-[4.5rem_5rem_1fr_4.5rem] items-end gap-2 sm:grid-cols-[5rem_6rem_8rem_5rem_1fr]">
        <label className="flex flex-col text-xs text-gray-500">
          Aantal
          <input inputMode="decimal" value={r.aantal} disabled={alleenLezen} onChange={(e) => onWijzig((x) => ({ ...x, aantal: e.target.value }))} className={veld} />
        </label>
        <label className="flex flex-col text-xs text-gray-500">
          Eenheid
          <input list="eenheden" value={r.eenheid} disabled={alleenLezen} onChange={(e) => onWijzig((x) => ({ ...x, eenheid: e.target.value }))} className={veld} />
        </label>
        <label className="flex flex-col text-xs text-gray-500">
          Prijs (€ excl.)
          <input inputMode="decimal" value={r.prijs} disabled={alleenLezen} onChange={(e) => onWijzig((x) => ({ ...x, prijs: e.target.value }))} className={veld} />
        </label>
        <label className="flex flex-col text-xs text-gray-500">
          Btw
          <select value={r.btw} disabled={alleenLezen} onChange={(e) => onWijzig((x) => ({ ...x, btw: Number(e.target.value) }))} className={veld}>
            {BTW_TARIEVEN.map((t) => (
              <option key={t} value={t}>
                {t}%
              </option>
            ))}
          </select>
        </label>
        <p className="col-span-4 text-right sm:col-span-1">
          <span className="block text-xs text-gray-500">Bedrag</span>
          <span className={`font-semibold ${bedrag === null ? "text-amber-700" : ""}`}>
            {bedrag === null ? "—" : toonBedrag(bedrag)}
          </span>
        </p>
      </div>

      <div className="text-xs text-gray-500">
        {r.code ? (
          <span>Uit prijslijst: {r.code}</span>
        ) : handmatig && !alleenLezen ? (
          <label className="flex flex-wrap items-center gap-2">
            <input
              type="checkbox"
              checked={r.naarPrijslijstGroep !== null}
              onChange={(e) => onWijzig((x) => ({ ...x, naarPrijslijstGroep: e.target.checked ? (groepen[0]?.id ?? null) : null }))}
              className="h-4 w-4 accent-merk-donker"
            />
            Bij opslaan ook toevoegen aan prijslijst
            {r.naarPrijslijstGroep !== null && (
              <select
                value={r.naarPrijslijstGroep}
                onChange={(e) => onWijzig((x) => ({ ...x, naarPrijslijstGroep: e.target.value }))}
                aria-label="Groep in prijslijst"
                className="rounded border border-gray-300 px-1 py-0.5"
              >
                {groepen.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.nummer} {g.naam}
                  </option>
                ))}
              </select>
            )}
          </label>
        ) : handmatig ? (
          <span>Handmatige regel</span>
        ) : null}
      </div>

      {!alleenLezen && (
        <label className="flex flex-wrap items-center gap-2 text-xs text-gray-600">
          Werkzaamheid:
          <select
            value={huidigZinnetje(r.omschrijving)}
            onChange={(e) => onWijzig((x) => ({ ...x, omschrijving: zetZinnetje(x.omschrijving, e.target.value) }))}
            aria-label="Werkzaamheid"
            className="rounded border border-gray-300 bg-white px-1.5 py-1 text-sm"
          >
            <option value="">(geen)</option>
            {ZINNETJES.map((z) => (
              <option key={z} value={z}>{z}</option>
            ))}
          </select>
        </label>
      )}

      {/* Op de PDF staan geen prijzen per regel; een verborgen regel telt wel mee in het bedrag van het onderdeel. */}
      <label className={`flex items-center gap-2 text-xs font-medium ${r.tonen ? "text-merk-donker" : "text-gray-500"}`}>
        <input
          type="checkbox"
          checked={r.tonen}
          disabled={alleenLezen}
          onChange={(e) => onWijzig((x) => ({ ...x, tonen: e.target.checked }))}
          className="h-4 w-4 accent-merk-donker"
        />
        {r.tonen ? "Op de offerte tonen (zonder prijs)" : "Niet op de offerte (telt wel mee in de prijs)"}
      </label>
    </li>
  );
}

function Knoppen({
  omhoog,
  omlaag,
  weg,
  wat,
  klein = false,
}: {
  omhoog?: () => void;
  omlaag?: () => void;
  weg: () => void;
  wat: string;
  klein?: boolean;
}) {
  const knop = `flex ${klein ? "h-8 w-8" : "h-9 w-9"} shrink-0 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 disabled:opacity-25`;
  return (
    <div className="flex shrink-0 items-center">
      <button type="button" onClick={omhoog} disabled={!omhoog} aria-label={`${wat} omhoog`} className={knop}>
        ↑
      </button>
      <button type="button" onClick={omlaag} disabled={!omlaag} aria-label={`${wat} omlaag`} className={knop}>
        ↓
      </button>
      <button type="button" onClick={weg} aria-label={`${wat} verwijderen`} className={`${knop} hover:bg-red-50 hover:text-red-700`}>
        ✕
      </button>
    </div>
  );
}
