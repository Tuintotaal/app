"use client";

import { useActionState, useState } from "react";
import type { Klant } from "@/lib/klanten";
import type { Project } from "@/lib/projecten";
import { projectOpslaan, type FormulierStatus } from "./acties";

export type KlantKeuze = Pick<Klant, "id" | "naam" | "klantnummer" | "adres" | "postcode" | "plaats">;

const invoer =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-3 text-base outline-none focus:border-merk-licht focus:ring-2 focus:ring-merk-licht/30";

export default function ProjectFormulier({
  klanten,
  project,
  klantId,
  vandaag,
}: {
  klanten: KlantKeuze[];
  project?: Project;
  klantId?: string; // vooraf gekozen klant (vanaf de klantpagina)
  vandaag: string;
}) {
  const [status, actie, bezig] = useActionState<FormulierStatus, FormData>(projectOpslaan, {});

  const begin = (veld: keyof Project, standaard = "") =>
    status.velden?.[veld] ?? (project?.[veld] as string | null | undefined) ?? standaard;

  const startKlant = klanten.find((k) => k.id === (project?.klant_id ?? klantId));
  const [gekozenKlant, setGekozenKlant] = useState(begin("klant_id", startKlant?.id ?? ""));
  const [adres, setAdres] = useState(begin("adres", startKlant?.adres ?? ""));
  const [postcode, setPostcode] = useState(begin("postcode", startKlant?.postcode ?? ""));
  const [plaats, setPlaats] = useState(begin("plaats", startKlant?.plaats ?? ""));

  // Bij een nieuw project het adres van de gekozen klant overnemen.
  function kiesKlant(id: string) {
    setGekozenKlant(id);
    const klant = klanten.find((k) => k.id === id);
    if (!project && klant) {
      setAdres(klant.adres ?? "");
      setPostcode(klant.postcode ?? "");
      setPlaats(klant.plaats ?? "");
    }
  }

  return (
    <form action={actie} className="flex flex-col gap-4">
      {project && <input type="hidden" name="id" value={project.id} />}

      <Veld label="Klant *">
        <select
          name="klant_id"
          required
          value={gekozenKlant}
          onChange={(e) => kiesKlant(e.target.value)}
          className={invoer}
        >
          <option value="" disabled>
            Kies een klant…
          </option>
          {klanten.map((k) => (
            <option key={k.id} value={k.id}>
              {k.naam} ({k.klantnummer})
            </option>
          ))}
        </select>
      </Veld>

      <Veld label="Projectnaam *">
        <input
          name="naam"
          required
          autoComplete="off"
          placeholder="Bijvoorbeeld: Aanleg achtertuin"
          defaultValue={begin("naam")}
          className={invoer}
        />
      </Veld>

      <fieldset className="flex flex-col gap-1">
        <legend className="mb-1 text-sm font-medium text-gray-700">Soort *</legend>
        <div className="grid grid-cols-2 gap-3">
          {(["onderhoud", "aanleg"] as const).map((soort) => (
            <label
              key={soort}
              className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-gray-300 py-3 font-medium has-[:checked]:border-merk-donker has-[:checked]:bg-merk-donker has-[:checked]:text-white"
            >
              <input
                type="radio"
                name="soort"
                value={soort}
                required
                defaultChecked={begin("soort", "aanleg") === soort}
                className="sr-only"
              />
              {soort === "onderhoud" ? "Onderhoud" : "Aanleg"}
            </label>
          ))}
        </div>
      </fieldset>

      <Veld label="Adres van het werk (straat en huisnummer)">
        <input name="adres" autoComplete="off" value={adres} onChange={(e) => setAdres(e.target.value)} className={invoer} />
      </Veld>
      <div className="grid grid-cols-[8rem_1fr] gap-3">
        <Veld label="Postcode">
          <input name="postcode" autoComplete="off" value={postcode} onChange={(e) => setPostcode(e.target.value)} className={invoer} />
        </Veld>
        <Veld label="Plaats">
          <input name="plaats" autoComplete="off" value={plaats} onChange={(e) => setPlaats(e.target.value)} className={invoer} />
        </Veld>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Veld label="Startdatum">
          <input
            name="startdatum"
            type="date"
            defaultValue={begin("startdatum", project ? "" : vandaag)}
            className={invoer}
          />
        </Veld>
        {project ? (
          <Veld label="Status">
            <select name="status" defaultValue={begin("status", "lopend")} className={invoer}>
              <option value="lopend">Lopend</option>
              <option value="afgerond">Afgerond</option>
            </select>
          </Veld>
        ) : (
          <input type="hidden" name="status" value="lopend" />
        )}
      </div>

      <Veld label="Notities">
        <textarea name="notities" rows={4} defaultValue={begin("notities")} className={invoer} />
      </Veld>

      {status.fout && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {status.fout}
        </p>
      )}

      <button
        type="submit"
        disabled={bezig}
        className="rounded-lg bg-merk-donker py-3 text-base font-semibold text-white transition hover:bg-merk-licht disabled:opacity-60"
      >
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
