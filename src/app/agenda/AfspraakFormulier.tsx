"use client";

import { useActionState, useState } from "react";
import { KWARTIEREN, kortTijd } from "@/lib/registraties";
import { afspraakOpslaan, type FormulierStatus } from "./acties";

export type ProjectKeuze = { id: string; naam: string; projectnummer: string; klantNaam: string };
export type KlantKeuze = { id: string; naam: string; plaats: string | null };

export type AfspraakInvoer = {
  id: string;
  datum: string;
  begintijd: string | null;
  project_id: string | null;
  klant_id: string | null;
  notitie: string | null;
};

const invoer =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-3 text-base outline-none focus:border-merk-licht focus:ring-2 focus:ring-merk-licht/30";

export default function AfspraakFormulier({
  projecten,
  klanten,
  afspraak,
  startDatum,
  startProject,
}: {
  projecten: ProjectKeuze[];
  klanten: KlantKeuze[];
  afspraak?: AfspraakInvoer;
  startDatum: string;
  startProject?: string;
}) {
  const [status, actie, bezig] = useActionState<FormulierStatus, FormData>(afspraakOpslaan, {});
  const v = status.velden;
  const [keuze, setKeuze] = useState(v?.keuze || (afspraak?.klant_id && !afspraak.project_id ? "klant" : "project"));

  return (
    <form action={actie} className="flex flex-col gap-4">
      {afspraak && <input type="hidden" name="id" value={afspraak.id} />}

      <div className="grid grid-cols-2 gap-3">
        <Veld label="Datum">
          <input type="date" name="datum" required defaultValue={v?.datum || afspraak?.datum || startDatum} className={invoer} />
        </Veld>
        <Veld label="Tijd (mag leeg)">
          <select name="begintijd" defaultValue={v?.begintijd ?? kortTijd(afspraak?.begintijd ?? null)} className={invoer}>
            <option value="">Geen tijd</option>
            {KWARTIEREN.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </Veld>
      </div>

      <fieldset className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <legend className="sr-only">Waar ga je heen?</legend>
        <span className="text-sm font-medium text-gray-700">Bij een</span>
        <div className="inline-flex rounded-full bg-gray-100 p-0.5 text-sm">
          {(["project", "klant"] as const).map((k) => (
            <label
              key={k}
              className="cursor-pointer rounded-full px-3 py-1 font-medium text-gray-600 has-[:checked]:bg-merk-donker has-[:checked]:text-white"
            >
              <input type="radio" name="keuze" value={k} checked={keuze === k} onChange={() => setKeuze(k)} className="sr-only" />
              {k === "project" ? "Project" : "Klant"}
            </label>
          ))}
        </div>
        {keuze === "klant" && <span className="text-xs text-gray-500">(nog geen project)</span>}
      </fieldset>

      {keuze === "project" ? (
        <Veld label="Project">
          <select name="project_id" required defaultValue={v?.project_id || afspraak?.project_id || startProject || ""} className={invoer}>
            <option value="" disabled>Kies een project…</option>
            {projecten.map((p) => (
              <option key={p.id} value={p.id}>
                {p.klantNaam} · {p.naam} ({p.projectnummer})
              </option>
            ))}
          </select>
        </Veld>
      ) : (
        <Veld label="Klant">
          <select name="klant_id" required defaultValue={v?.klant_id || afspraak?.klant_id || ""} className={invoer}>
            <option value="" disabled>Kies een klant…</option>
            {klanten.map((k) => (
              <option key={k.id} value={k.id}>
                {k.naam}{k.plaats ? ` (${k.plaats})` : ""}
              </option>
            ))}
          </select>
        </Veld>
      )}

      <Veld label="Notitie">
        <textarea name="notitie" rows={3} defaultValue={v?.notitie ?? afspraak?.notitie ?? ""} placeholder="Bijvoorbeeld: heg snoeien, materiaal meenemen" className={invoer} />
      </Veld>

      {status.fout && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {status.fout}
        </p>
      )}

      <button type="submit" disabled={bezig} className="rounded-lg bg-merk-donker py-3 font-semibold text-white hover:bg-merk-licht disabled:opacity-60">
        {bezig ? "Bezig met opslaan…" : "Opslaan"}
      </button>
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
