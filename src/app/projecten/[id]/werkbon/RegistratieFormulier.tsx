"use client";

import { useActionState, useState } from "react";
import ArtikelKiezer from "@/components/ArtikelKiezer";
import { decimaalNaarCenten, decimaalNaarDuizendsten, leesAantal, regelbedrag, toonBedrag } from "@/lib/geld";
import type { Prijsgroep, Prijsitem } from "@/lib/prijzen";
import {
  JOB_LABEL,
  KWARTIEREN,
  kortTijd,
  leesTotaalUren,
  PAUZES,
  tijdNaarMinuten,
  toonDuur,
  type Job,
  type Registratie,
  type RegistratieSoort,
} from "@/lib/registraties";
import { registratieOpslaan, type FormulierStatus } from "./acties";

const invoer =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-3 text-base outline-none focus:border-merk-licht focus:ring-2 focus:ring-merk-licht/30";

export default function RegistratieFormulier({
  projectId,
  soort,
  standaardJob,
  registratie,
  vandaag,
  groepen,
  artikelen,
}: {
  projectId: string;
  soort: RegistratieSoort;
  standaardJob: Job;
  registratie?: Registratie;
  vandaag: string;
  groepen: Prijsgroep[];
  artikelen: Prijsitem[];
}) {
  const [status, actie, bezig] = useActionState<FormulierStatus, FormData>(registratieOpslaan, {});
  const v = status.velden;

  const [begin, setBegin] = useState(v?.begintijd || kortTijd(registratie?.begintijd ?? null) || "08:00");
  const [eind, setEind] = useState(v?.eindtijd || kortTijd(registratie?.eindtijd ?? null) || "16:30");
  const [pauze, setPauze] = useState(Number(v?.pauze_minuten || (registratie?.pauze_minuten ?? 30)));
  const [artikelId, setArtikelId] = useState(v?.prijsitem_id || registratie?.prijsitem_id || "");
  const [aantal, setAantal] = useState(
    v?.aantal ??
      (registratie?.aantal != null
        ? String(decimaalNaarDuizendsten(registratie.aantal) / 1000).replace(".", ",")
        : "1"),
  );
  const [kiezerOpen, setKiezerOpen] = useState(false);
  const [invoerWijze, setInvoerWijze] = useState<"tijden" | "totaal">(
    (v?.invoer as "tijden" | "totaal") || (registratie && !registratie.begintijd && registratie.soort === "werkuren" ? "totaal" : "tijden"),
  );
  const [totaal, setTotaal] = useState(
    v?.totaal_uren ?? (registratie?.totaal_minuten ? String(registratie.totaal_minuten / 60).replace(".", ",") : ""),
  );
  const totaalMinuten = leesTotaalUren(totaal);

  const gekozen = artikelen.find((a) => a.id === artikelId);
  const gewerkt = tijdNaarMinuten(eind) - tijdNaarMinuten(begin) - pauze;
  const aantalD = leesAantal(aantal);
  const prijs = gekozen ? (decimaalNaarCenten(gekozen.verkoopprijs) ?? 0) : null;

  return (
    <form action={actie} className="flex flex-col gap-4">
      {registratie && <input type="hidden" name="id" value={registratie.id} />}
      <input type="hidden" name="project_id" value={projectId} />
      <input type="hidden" name="soort" value={soort} />

      <Veld label="Datum">
        <input type="date" name="datum" required defaultValue={v?.datum || registratie?.datum || vandaag} className={invoer} />
      </Veld>

      {soort === "werkuren" && (
        <fieldset className="flex items-center gap-3">
          <legend className="sr-only">Hoe vul je de uren in?</legend>
          <div className="inline-flex rounded-full bg-gray-100 p-0.5 text-sm">
            {(["tijden", "totaal"] as const).map((m) => (
              <label key={m} className="cursor-pointer rounded-full px-3 py-1 font-medium text-gray-600 has-[:checked]:bg-merk-donker has-[:checked]:text-white">
                <input type="radio" name="invoer" value={m} checked={invoerWijze === m} onChange={() => setInvoerWijze(m)} className="sr-only" />
                {m === "tijden" ? "Van–tot" : "Totaal uren"}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {soort === "werkuren" && invoerWijze === "totaal" ? (
        <>
          <Veld label="Totaal uren (per kwartier)">
            <input
              name="totaal_uren"
              inputMode="decimal"
              value={totaal}
              onChange={(e) => setTotaal(e.target.value)}
              placeholder="Bijvoorbeeld 6,5 of 16"
              className={invoer}
            />
          </Veld>
          <p className={`rounded-lg px-3 py-2 text-sm ${totaalMinuten ? "bg-merk-zacht text-merk-donker" : "bg-gray-50 text-gray-600"}`}>
            {totaalMinuten ? <>Totaal: <strong>{toonDuur(totaalMinuten)}</strong></> : "Typ het aantal uren: 6,25 = 6 uur en een kwartier, 6,5 = 6,5 uur."}
          </p>
        </>
      ) : soort === "werkuren" ? (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Veld label="Begin">
              <select name="begintijd" value={begin} onChange={(e) => setBegin(e.target.value)} className={invoer}>
                {KWARTIEREN.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </Veld>
            <Veld label="Einde">
              <select name="eindtijd" value={eind} onChange={(e) => setEind(e.target.value)} className={invoer}>
                {KWARTIEREN.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </Veld>
          </div>
          <Veld label="Pauze">
            <select name="pauze_minuten" value={pauze} onChange={(e) => setPauze(Number(e.target.value))} className={invoer}>
              {PAUZES.map((p) => (
                <option key={p} value={p}>{p === 0 ? "Geen pauze" : `${p} minuten`}</option>
              ))}
            </select>
          </Veld>
          <p className={`rounded-lg px-3 py-2 text-sm ${gewerkt > 0 ? "bg-merk-zacht text-merk-donker" : "bg-red-50 text-red-700"}`}>
            {gewerkt > 0 ? <>Gewerkt: <strong>{toonDuur(gewerkt)}</strong></> : "De eindtijd moet na de begintijd (plus pauze) liggen."}
          </p>
        </>
      ) : (
        <>
          <input type="hidden" name="prijsitem_id" value={artikelId} />
          <Veld label={soort === "materieel" ? "Materieel" : "Artikel"}>
            <button
              type="button"
              onClick={() => setKiezerOpen(true)}
              className={`${invoer} flex items-center justify-between gap-2 text-left`}
            >
              {gekozen ? (
                <span className="min-w-0">
                  <span className="mr-2 font-mono text-xs text-gray-500">{gekozen.code}</span>
                  {gekozen.naam}
                </span>
              ) : registratie && !gekozen ? (
                <span className="min-w-0">{registratie.omschrijving}</span>
              ) : (
                <span className="text-gray-500">Kies uit prijslijst…</span>
              )}
              <span className="shrink-0 text-merk-donker">Kiezen</span>
            </button>
          </Veld>
          <Veld label={`Aantal${gekozen ? ` (${gekozen.eenheid})` : registratie?.eenheid ? ` (${registratie.eenheid})` : ""}`}>
            <input name="aantal" inputMode="decimal" value={aantal} onChange={(e) => setAantal(e.target.value)} className={invoer} />
          </Veld>
          {prijs !== null && aantalD != null && (
            <p className="rounded-lg bg-merk-zacht px-3 py-2 text-sm text-merk-donker">
              {toonBedrag(prijs)} per {gekozen?.eenheid} · samen <strong>{toonBedrag(regelbedrag(prijs, aantalD))}</strong> excl. btw
            </p>
          )}
        </>
      )}

      {soort === "werkuren" && (
        <Veld label="Wie (mag leeg)">
          <input
            name="medewerker_naam"
            autoComplete="off"
            defaultValue={v?.medewerker_naam ?? registratie?.medewerker_naam ?? ""}
            placeholder="Bijvoorbeeld: Piet en Kees"
            className={invoer}
          />
        </Veld>
      )}

      <fieldset>
        <legend className="mb-1 text-sm font-medium text-gray-700">Job</legend>
        <div className="flex flex-col gap-2">
          {(["onderhoud", "aanleg", "meerwerk"] as const).map((j) => (
            <label
              key={j}
              className="flex cursor-pointer items-center gap-3 rounded-lg border border-gray-300 px-3 py-3 has-[:checked]:border-merk-donker has-[:checked]:bg-merk-zacht"
            >
              <input
                type="radio"
                name="job"
                value={j}
                defaultChecked={(v?.job || registratie?.job || standaardJob) === j}
                className="h-5 w-5 accent-merk-donker"
              />
              <span className="font-medium">{JOB_LABEL[j]}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <Veld label="Notitie">
        <textarea name="notitie" rows={3} defaultValue={v?.notitie ?? registratie?.notitie ?? ""} placeholder="Bijvoorbeeld: heg gesnoeid, gras gemaaid" className={invoer} />
      </Veld>

      {status.fout && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {status.fout}
        </p>
      )}

      <button
        type="submit"
        disabled={bezig}
        className="rounded-lg bg-merk-donker py-3 text-base font-semibold text-white hover:bg-merk-licht disabled:opacity-60"
      >
        {bezig ? "Bezig met opslaan…" : "Opslaan"}
      </button>

      {kiezerOpen && (
        <ArtikelKiezer
          groepen={groepen}
          artikelen={artikelen}
          onKies={(a) => {
            setArtikelId(a.id);
            setKiezerOpen(false);
          }}
          onSluit={() => setKiezerOpen(false)}
        />
      )}
    </form>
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
