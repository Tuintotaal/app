"use client";

import { useState, useTransition } from "react";
import { dagenTussen, toonDatum } from "@/lib/datum";
import { berekenSaldo, berekenVerlof, toonUren, VERLOF_LABEL, VERLOF_STATUS, werkdagen, type Verlof, type VerlofSoort } from "@/lib/verlof";
import { medewerkerToevoegen, rechtenOpslaan, verlofStatusZetten, verlofToevoegen, verlofVerwijderen, type Resultaat } from "./acties";

const invoer = "w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-base outline-none focus:border-merk-licht focus:ring-2 focus:ring-merk-licht/30";
const hoofdknop = "rounded-lg bg-merk-donker px-4 py-2.5 font-semibold text-white hover:bg-merk-licht disabled:opacity-50";
const kleineKnop = "rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50";
const SOORTEN: VerlofSoort[] = ["vakantie", "atv"];

// Voert een actie uit en onthoudt of die bezig is of mislukte.
function useActie() {
  const [bezig, start] = useTransition();
  const [fout, setFout] = useState<string | null>(null);
  function voerUit(actie: () => Promise<Resultaat>, gelukt?: () => void) {
    setFout(null);
    start(async () => {
      try {
        const r = await actie();
        if (r.fout) setFout(r.fout);
        else gelukt?.();
      } catch {
        setFout("Geen verbinding. Probeer het opnieuw.");
      }
    });
  }
  return { bezig, fout, voerUit };
}

export default function MedewerkerKaart({
  medewerker,
  jaar,
  vandaag,
  recht,
  verlof,
  gewerkt,
}: {
  medewerker: { id: string; naam: string };
  jaar: number;
  vandaag: string;
  recht: { vakantie: number; atv: number } | null;
  verlof: Verlof[];
  gewerkt: { dit: number; vorig: number };
}) {
  const { bezig, fout, voerUit } = useActie();
  const [open, setOpen] = useState<"rechten" | "verlof" | null>(recht ? null : "rechten");

  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-gray-200 bg-white p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-xl font-semibold text-merk-donker">{medewerker.naam}</h2>
        <p className="text-right text-sm text-gray-600">
          Gewerkt in {jaar}: <strong>{toonUren(gewerkt.dit)} uur</strong>
          <span className="block text-xs text-gray-500">In {jaar - 1}: {toonUren(gewerkt.vorig)} uur</span>
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {SOORTEN.map((soort) => {
          const s = berekenSaldo(recht?.[soort] ?? 0, verlof, soort);
          return (
            <div key={soort} className={`rounded-xl p-3 ${s.over < 0 ? "bg-red-50 text-red-800" : "bg-merk-zacht text-merk-donker"}`}>
              <p className="text-sm font-medium">{VERLOF_LABEL[soort]} over</p>
              <p className="text-2xl font-semibold">{toonUren(s.over)} uur</p>
              <p className="mt-1 text-xs">{toonUren(s.recht)} recht − {toonUren(s.opgenomen)} opgenomen</p>
              {s.aangevraagd > 0 && <p className="text-xs">{toonUren(s.aangevraagd)} uur aangevraagd</p>}
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setOpen(open === "verlof" ? null : "verlof")} aria-expanded={open === "verlof"} className={hoofdknop}>+ Verlof invoeren</button>
        <button type="button" onClick={() => setOpen(open === "rechten" ? null : "rechten")} aria-expanded={open === "rechten"} className={kleineKnop}>Uren per jaar instellen</button>
      </div>

      {open === "rechten" && <RechtenFormulier medewerkerId={medewerker.id} jaar={jaar} recht={recht} onKlaar={() => setOpen(null)} />}
      {open === "verlof" && <VerlofFormulier medewerkerId={medewerker.id} standaardDatum={vandaag.startsWith(String(jaar)) ? vandaag : `${jaar}-01-01`} onKlaar={() => setOpen(null)} />}
      {fout && <Fout tekst={fout} />}

      {verlof.length > 0 && (
        <ul className="divide-y divide-gray-100 border-t border-gray-100">
          {verlof.map((v) => (
            <li key={v.id} className="flex flex-col gap-2 py-3 text-sm">
              <div className="flex items-start justify-between gap-3">
                <span>
                  <span className="block font-medium">{VERLOF_LABEL[v.soort]} · {toonUren(v.minuten)} uur</span>
                  <span className="text-gray-500">{v.van === v.tot ? toonDatum(v.van) : `${toonDatum(v.van)} t/m ${toonDatum(v.tot)}`}</span>
                  <span className="block text-gray-500">{werkdagen(v.van, v.tot)} werkdagen in deze periode</span>
                  {v.minuten > werkdagen(v.van, v.tot) * 8 * 60 && (
                    <span className="mt-1 block text-amber-800">Let op: dit is meer dan 8 uur per werkdag. Is het weekend meegeteld? Verwijder dit verlof en voer het opnieuw in.</span>
                  )}
                  {v.notitie && <span className="block text-gray-500">{v.notitie}</span>}
                </span>
                <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${VERLOF_STATUS[v.status].kleur}`}>{VERLOF_STATUS[v.status].label}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {v.status !== "goedgekeurd" && <button type="button" disabled={bezig} onClick={() => voerUit(() => verlofStatusZetten(v.id, "goedgekeurd"))} className={kleineKnop}>Goedkeuren</button>}
                {v.status !== "afgewezen" && <button type="button" disabled={bezig} onClick={() => voerUit(() => verlofStatusZetten(v.id, "afgewezen"))} className={kleineKnop}>Afwijzen</button>}
                <button
                  type="button"
                  disabled={bezig}
                  onClick={() => window.confirm("Dit verlof verwijderen? De uren komen dan weer vrij.") && voerUit(() => verlofVerwijderen(v.id))}
                  className={`${kleineKnop} text-red-700`}
                >
                  Verwijderen
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function RechtenFormulier({ medewerkerId, jaar, recht, onKlaar }: { medewerkerId: string; jaar: number; recht: { vakantie: number; atv: number } | null; onKlaar: () => void }) {
  const { bezig, fout, voerUit } = useActie();
  const tekst = (minuten?: number) => (minuten ? String(minuten / 60).replace(".", ",") : "");
  const [vakantie, setVakantie] = useState(tekst(recht?.vakantie));
  const [atv, setAtv] = useState(tekst(recht?.atv));
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        voerUit(() => rechtenOpslaan(medewerkerId, jaar, vakantie, atv), onKlaar);
      }}
      className="flex flex-col gap-3 rounded-xl bg-gray-50 p-3"
    >
      <div className="grid grid-cols-2 gap-3">
        <Veld label={`Vakantie-uren ${jaar}`}><input inputMode="decimal" value={vakantie} onChange={(e) => setVakantie(e.target.value)} placeholder="0" className={invoer} /></Veld>
        <Veld label={`ATV-uren ${jaar}`}><input inputMode="decimal" value={atv} onChange={(e) => setAtv(e.target.value)} placeholder="0" className={invoer} /></Veld>
      </div>
      <p className="text-xs text-gray-500">Het totaal voor het hele jaar. Uren die over zijn van vorig jaar tel je hier zelf bij op.</p>
      {fout && <Fout tekst={fout} />}
      <button type="submit" disabled={bezig} className={hoofdknop}>{bezig ? "Opslaan…" : "Opslaan"}</button>
    </form>
  );
}

function VerlofFormulier({ medewerkerId, standaardDatum, onKlaar }: { medewerkerId: string; standaardDatum: string; onKlaar: () => void }) {
  const { bezig, fout, voerUit } = useActie();
  const [soort, setSoort] = useState<VerlofSoort>("vakantie");
  const [van, setVan] = useState(standaardDatum);
  const [tot, setTot] = useState(standaardDatum);
  const [urenPerDag, setUrenPerDag] = useState("8");
  const [feestdagen, setFeestdagen] = useState("0");
  const [goedgekeurd, setGoedgekeurd] = useState(false);
  const [notitie, setNotitie] = useState("");
  const geldig = Boolean(van && tot && van <= tot && van.slice(0, 4) === tot.slice(0, 4));
  const verlof = geldig ? berekenVerlof(van, tot, urenPerDag, Number(feestdagen || 0)) : null;
  const weekend = geldig ? dagenTussen(van, tot) + 1 - werkdagen(van, tot) : 0;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        voerUit(() => verlofToevoegen({ medewerkerId, soort, van, tot, urenPerDag, feestdagen: Number(feestdagen || 0), goedgekeurd, notitie }), onKlaar);
      }}
      className="flex flex-col gap-3 rounded-xl bg-gray-50 p-3"
    >
      <div role="group" aria-label="Soort verlof" className="grid grid-cols-2 gap-2">
        {SOORTEN.map((s) => (
          <button key={s} type="button" aria-pressed={soort === s} onClick={() => setSoort(s)} className={`rounded-lg border px-3 py-2.5 font-semibold ${soort === s ? "border-merk-donker bg-merk-donker text-white" : "border-gray-300 bg-white"}`}>
            {VERLOF_LABEL[s]}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Veld label="Van">
          <input type="date" required value={van} onChange={(e) => { setVan(e.target.value); if (tot < e.target.value) setTot(e.target.value); }} className={invoer} />
        </Veld>
        <Veld label="Tot en met"><input type="date" required value={tot} onChange={(e) => setTot(e.target.value)} className={invoer} /></Veld>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Veld label="Uren per werkdag"><input inputMode="decimal" required value={urenPerDag} onChange={(e) => setUrenPerDag(e.target.value)} className={invoer} /></Veld>
        <Veld label="Feestdagen (ma-vr)"><input inputMode="numeric" value={feestdagen} onChange={(e) => setFeestdagen(e.target.value)} className={invoer} /></Veld>
      </div>
      {verlof && (
        <p className={`rounded-lg px-3 py-2 text-sm ${verlof.fout === null ? "bg-merk-zacht text-merk-donker" : "bg-amber-50 text-amber-800"}`}>
          {verlof.fout === null ? (
            <>
              {verlof.dagen} {verlof.dagen === 1 ? "werkdag" : "werkdagen"} × {urenPerDag} uur = <strong>{toonUren(verlof.minuten)} uur</strong> verlof.
              {weekend > 0 && ` Zaterdag en zondag (${weekend} ${weekend === 1 ? "dag" : "dagen"}) tellen niet mee.`}
            </>
          ) : (
            verlof.fout
          )}
        </p>
      )}
      <p className="text-xs text-gray-500">Halve dag vrij? Vul dan 4 uur per werkdag in. Valt er een feestdag op een werkdag in deze periode, vul dan in hoeveel; die gaan er ook niet af.</p>
      <Veld label="Notitie (mag leeg)"><input value={notitie} onChange={(e) => setNotitie(e.target.value)} className={invoer} /></Veld>
      <label className="flex items-center gap-3 text-sm font-medium">
        <input type="checkbox" checked={goedgekeurd} onChange={(e) => setGoedgekeurd(e.target.checked)} className="h-5 w-5 accent-merk-donker" />
        Meteen goedkeuren (uren gaan er direct af)
      </label>
      {fout && <Fout tekst={fout} />}
      <button type="submit" disabled={bezig} className={hoofdknop}>{bezig ? "Opslaan…" : "Verlof opslaan"}</button>
    </form>
  );
}

export function MedewerkerToevoegen({ leeg }: { leeg: boolean }) {
  const { bezig, fout, voerUit } = useActie();
  const [naam, setNaam] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        voerUit(() => medewerkerToevoegen(naam), () => setNaam(""));
      }}
      className="flex flex-col gap-3 rounded-2xl border-2 border-dashed border-gray-300 p-4"
    >
      <Veld label={leeg ? "Voeg je eerste medewerker toe" : "Medewerker toevoegen"}>
        <input required value={naam} onChange={(e) => setNaam(e.target.value)} autoComplete="off" placeholder="Naam" className={invoer} />
      </Veld>
      <p className="text-xs text-gray-500">Gebruik dezelfde naam als bij de werkuren (alleen de voornaam mag ook). Dan telt de app de gewerkte uren vanzelf op.</p>
      {fout && <Fout tekst={fout} />}
      <button type="submit" disabled={bezig} className={hoofdknop}>{bezig ? "Opslaan…" : "Toevoegen"}</button>
    </form>
  );
}

function Fout({ tekst }: { tekst: string }) {
  return <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{tekst}</p>;
}

function Veld({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">{label}{children}</label>;
}
