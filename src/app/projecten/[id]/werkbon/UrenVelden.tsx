"use client";

import { useState } from "react";
import { decimaalNaarCenten, toonBedrag } from "@/lib/geld";
import type { Prijsitem } from "@/lib/prijzen";
import { KWARTIEREN, kortTijd, leesTotaalUren, PAUZES, tijdNaarMinuten, toonDuur, type Job, type Registratie } from "@/lib/registraties";
import { personenVoorJob, type Tijden, type UrenInvoer } from "@/lib/uren";

const invoer =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-3 text-base outline-none focus:border-merk-licht focus:ring-2 focus:ring-merk-licht/30";

const ANDERS = ""; // sleutel voor "Iemand anders" (een persoon heeft altijd een naam)

function beginTijden(r?: Registratie): Tijden {
  return {
    invoer: r?.totaal_minuten != null ? "totaal" : "tijden",
    begin: kortTijd(r?.begintijd ?? null) || "08:00",
    eind: kortTijd(r?.eindtijd ?? null) || "16:30",
    pauze: r && r.totaal_minuten == null ? r.pauze_minuten : 30,
    totaal: r?.totaal_minuten != null ? String(r.totaal_minuten / 60).replace(".", ",") : "",
  };
}

// Wie heeft er gewerkt (knoppen) en hoe lang: voor iedereen hetzelfde of per persoon.
// Elke persoon wordt een eigen urenregel met het eigen uurtarief.
export default function UrenVelden({
  tarieven,
  job,
  registratie,
  standaardTariefId,
}: {
  tarieven: Prijsitem[];
  job: Job;
  registratie?: Registratie;
  standaardTariefId?: string | null;
}) {
  const personen = personenVoorJob(tarieven, job);
  const wijzigen = Boolean(registratie); // bij wijzigen gaat het om één persoon

  const [gekozen, setGekozen] = useState<string[]>(() => {
    if (!registratie) return personen.length === 0 ? [ANDERS] : [];
    const opNaam = personen.find((p) => p.naam === registratie.medewerker_naam);
    const opTarief =
      registratie.prijsitem_id !== standaardTariefId
        ? personen.find((p) => p.tarief.id === registratie.prijsitem_id)
        : undefined;
    return [(opNaam ?? opTarief)?.naam ?? ANDERS];
  });
  const [andereNaam, setAndereNaam] = useState(
    gekozen[0] === ANDERS ? (registratie?.medewerker_naam ?? "") : "",
  );
  const [apart, setApart] = useState(false);
  const [samen, setSamen] = useState<Tijden>(() => beginTijden(registratie));
  const [perPersoon, setPerPersoon] = useState<Record<string, Tijden>>({});

  // Altijd in de volgorde van de knoppen.
  const wie = [...personen.map((p) => p.naam), ANDERS].filter((naam) => gekozen.includes(naam));
  const isApart = apart && wie.length > 1;
  const tijdenVan = (naam: string) => (isApart ? (perPersoon[naam] ?? samen) : samen);
  const label = (naam: string) => naam || andereNaam.trim() || "Iemand anders";

  function kies(naam: string) {
    if (wijzigen) setGekozen([naam]);
    else setGekozen((g) => (g.includes(naam) ? g.filter((n) => n !== naam) : [...g, naam]));
  }

  const uren: UrenInvoer[] = wie.map((naam) => ({
    ...tijdenVan(naam),
    naam: naam || andereNaam,
    tarief_id: personen.find((p) => p.naam === naam)?.tarief.id ?? "",
  }));

  return (
    <>
      <input type="hidden" name="uren" value={JSON.stringify(uren)} />

      <div role="group" aria-label="Wie heeft er gewerkt?">
        <p className="mb-1 text-sm font-medium text-gray-700">
          Wie heeft er gewerkt?{!wijzigen && personen.length > 1 && <span className="font-normal text-gray-500"> (meer mag)</span>}
        </p>
        <div className="grid grid-cols-2 gap-2">
          {personen.map((p) => (
            <Knop key={p.naam} aan={gekozen.includes(p.naam)} onClick={() => kies(p.naam)}>
              <span className="block truncate font-semibold">{p.naam}</span>
              <span className="block text-xs opacity-80">{toonBedrag(decimaalNaarCenten(p.tarief.verkoopprijs) ?? 0)} per uur</span>
            </Knop>
          ))}
          <Knop aan={gekozen.includes(ANDERS)} onClick={() => kies(ANDERS)}>
            <span className="block truncate font-semibold">Iemand anders</span>
            <span className="block text-xs opacity-80">standaardtarief</span>
          </Knop>
        </div>
        {personen.length === 0 && (
          <p className="mt-2 text-sm text-gray-500">
            Zet in de prijslijst, groep Uren, per persoon een tarief (bijvoorbeeld &ldquo;Uurtarief Piet&rdquo;). Dan kun je die persoon hier kiezen.
          </p>
        )}
      </div>

      {gekozen.includes(ANDERS) && (
        <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
          Naam (mag leeg)
          <input autoComplete="off" value={andereNaam} onChange={(e) => setAndereNaam(e.target.value)} className={invoer} />
        </label>
      )}

      {wie.length > 1 && (
        <div role="group" aria-label="Tijden invullen" className="grid grid-cols-2 gap-2">
          <Knop aan={!isApart} onClick={() => setApart(false)}>
            <span className="font-semibold">{wie.length === 2 ? "Allebei dezelfde tijden" : "Allemaal dezelfde tijden"}</span>
          </Knop>
          <Knop aan={isApart} onClick={() => setApart(true)}>
            <span className="font-semibold">Apart invullen</span>
          </Knop>
        </div>
      )}

      {isApart ? (
        wie.map((naam) => (
          <fieldset key={naam} className="flex flex-col gap-3 rounded-lg border border-gray-300 p-3">
            <legend className="px-1 font-semibold text-merk-donker">{label(naam)}</legend>
            <TijdVelden waarde={tijdenVan(naam)} onWijzig={(t) => setPerPersoon((p) => ({ ...p, [naam]: t }))} />
          </fieldset>
        ))
      ) : (
        <TijdVelden waarde={samen} onWijzig={setSamen} aantalPersonen={wie.length} />
      )}
    </>
  );
}

function Knop({ aan, onClick, children }: { aan: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={aan}
      onClick={onClick}
      className={`min-w-0 rounded-lg border px-3 py-3 text-left text-base ${
        aan ? "border-merk-donker bg-merk-donker text-white" : "border-gray-300 bg-white text-gray-800"
      }`}
    >
      {children}
    </button>
  );
}

function TijdVelden({
  waarde,
  onWijzig,
  aantalPersonen = 1,
}: {
  waarde: Tijden;
  onWijzig: (t: Tijden) => void;
  aantalPersonen?: number;
}) {
  const zet = (deel: Partial<Tijden>) => onWijzig({ ...waarde, ...deel });
  const perPersoon = aantalPersonen > 1 ? " per persoon" : "";
  const minuten =
    waarde.invoer === "totaal"
      ? leesTotaalUren(waarde.totaal)
      : tijdNaarMinuten(waarde.eind) - tijdNaarMinuten(waarde.begin) - waarde.pauze;
  const goed = minuten !== null && minuten > 0;

  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label="Hoe vul je de uren in?" className="inline-flex self-start rounded-full bg-gray-100 p-0.5 text-sm">
        {(["tijden", "totaal"] as const).map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={waarde.invoer === m}
            onClick={() => zet({ invoer: m })}
            className={`rounded-full px-3 py-1 font-medium ${waarde.invoer === m ? "bg-merk-donker text-white" : "text-gray-600"}`}
          >
            {m === "tijden" ? "Van–tot" : "Totaal uren"}
          </button>
        ))}
      </div>

      {waarde.invoer === "totaal" ? (
        <Veld label={`Totaal uren${perPersoon} (per kwartier)`}>
          <input
            inputMode="decimal"
            value={waarde.totaal}
            onChange={(e) => zet({ totaal: e.target.value })}
            placeholder="Bijvoorbeeld 6,5 of 8"
            className={invoer}
          />
        </Veld>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Veld label="Begin">
              <select value={waarde.begin} onChange={(e) => zet({ begin: e.target.value })} className={invoer}>
                {KWARTIEREN.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </Veld>
            <Veld label="Einde">
              <select value={waarde.eind} onChange={(e) => zet({ eind: e.target.value })} className={invoer}>
                {KWARTIEREN.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </Veld>
          </div>
          <Veld label="Pauze">
            <select value={waarde.pauze} onChange={(e) => zet({ pauze: Number(e.target.value) })} className={invoer}>
              {PAUZES.map((p) => <option key={p} value={p}>{p === 0 ? "Geen pauze" : `${p} minuten`}</option>)}
            </select>
          </Veld>
        </>
      )}

      <p className={`rounded-lg px-3 py-2 text-sm ${goed ? "bg-merk-zacht text-merk-donker" : waarde.invoer === "totaal" ? "bg-gray-50 text-gray-600" : "bg-red-50 text-red-700"}`}>
        {goed ? (
          <>
            Gewerkt{perPersoon}: <strong>{toonDuur(minuten)}</strong>
            {aantalPersonen > 1 && <> · samen <strong>{toonDuur(minuten * aantalPersonen)}</strong></>}
          </>
        ) : waarde.invoer === "totaal" ? (
          "Typ het aantal uren: 6,25 = 6 uur en een kwartier, 6,5 = 6,5 uur."
        ) : (
          "De eindtijd moet na de begintijd (plus pauze) liggen."
        )}
      </p>
    </div>
  );
}

function Veld({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
      {label}
      {children}
    </label>
  );
}
