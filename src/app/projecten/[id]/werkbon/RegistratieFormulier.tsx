"use client";

import { startTransition, useActionState, useState } from "react";
import ArtikelKiezer from "@/components/ArtikelKiezer";
import { decimaalNaarCenten, decimaalNaarDuizendsten, leesAantal, regelbedrag, toonBedrag } from "@/lib/geld";
import type { Prijsgroep, Prijsitem } from "@/lib/prijzen";
import { JOB_LABEL, type Job, type Registratie, type RegistratieSoort } from "@/lib/registraties";
import { registratieOpslaan, type FormulierStatus } from "./acties";
import UrenVelden from "./UrenVelden";

const invoer =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-3 text-base outline-none focus:border-merk-licht focus:ring-2 focus:ring-merk-licht/30";

export default function RegistratieFormulier({
  projectId,
  soort,
  standaardJob,
  registratie,
  standaardTariefId,
  vandaag,
  groepen,
  artikelen,
}: {
  projectId: string;
  soort: RegistratieSoort;
  standaardJob: Job;
  registratie?: Registratie;
  standaardTariefId?: string | null;
  vandaag: string;
  groepen: Prijsgroep[];
  artikelen: Prijsitem[];
}) {
  const [status, actie, bezig] = useActionState<FormulierStatus, FormData>(registratieOpslaan, {});
  const v = status.velden;

  const [job, setJob] = useState<Job>((v?.job as Job) || registratie?.job || standaardJob);
  const [artikelId, setArtikelId] = useState(v?.prijsitem_id || registratie?.prijsitem_id || "");
  const [aantal, setAantal] = useState(
    v?.aantal ??
      (registratie?.aantal != null
        ? String(decimaalNaarDuizendsten(registratie.aantal) / 1000).replace(".", ",")
        : "1"),
  );
  const [kiezerOpen, setKiezerOpen] = useState(false);

  const gekozen = artikelen.find((a) => a.id === artikelId);
  const aantalD = leesAantal(aantal);
  const prijs = gekozen ? (decimaalNaarCenten(gekozen.verkoopprijs) ?? 0) : null;

  return (
    <form
      onSubmit={(e) => {
        // Zelf versturen: zo blijven alle ingevulde velden staan als er een fout is.
        e.preventDefault();
        const gegevens = new FormData(e.currentTarget);
        startTransition(() => actie(gegevens));
      }}
      className="flex flex-col gap-4"
    >
      {registratie && <input type="hidden" name="id" value={registratie.id} />}
      <input type="hidden" name="project_id" value={projectId} />
      <input type="hidden" name="soort" value={soort} />

      <Veld label="Datum">
        <input type="date" name="datum" required defaultValue={v?.datum || registratie?.datum || vandaag} className={invoer} />
      </Veld>

      {soort === "werkuren" ? (
        <UrenVelden tarieven={artikelen} job={job} registratie={registratie} standaardTariefId={standaardTariefId} />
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
                checked={job === j}
                onChange={() => setJob(j)}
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
