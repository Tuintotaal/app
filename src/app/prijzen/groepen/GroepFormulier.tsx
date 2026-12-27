"use client";

import { useActionState } from "react";
import { BTW_TARIEVEN, SOORT_LABEL, SOORTEN, toonPercentage, ZINNETJES, type Prijsgroep } from "@/lib/prijzen";
import { groepOpslaan, type FormulierStatus } from "../acties";

const invoer =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-base outline-none focus:border-merk-licht focus:ring-2 focus:ring-merk-licht/30";

// Formulier voor één groep (wijzigen) of een nieuwe groep (zonder groep).
export default function GroepFormulier({ groep }: { groep?: Prijsgroep }) {
  const [status, actie, bezig] = useActionState<FormulierStatus, FormData>(groepOpslaan, {});
  const v = status.velden;

  return (
    <form action={actie} className="flex flex-col gap-3">
      {groep && <input type="hidden" name="id" value={groep.id} />}

      <div className="grid grid-cols-[1fr_6rem] gap-3">
        <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
          Naam
          <input name="naam" required defaultValue={v?.naam ?? groep?.naam ?? ""} className={invoer} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
          Opslag %
          <input
            name="standaard_opslag"
            inputMode="decimal"
            defaultValue={v?.standaard_opslag ?? toonPercentage(groep?.standaard_opslag ?? 0)}
            className={invoer}
          />
        </label>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
          Standaard btw
          <select name="standaard_btw" defaultValue={v?.standaard_btw ?? String(groep?.standaard_btw ?? 21)} className={invoer}>
            {BTW_TARIEVEN.map((t) => (
              <option key={t} value={t}>
                {t}%
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
          Soort
          <select name="soort" defaultValue={v?.soort ?? groep?.soort ?? "materiaal"} className={invoer}>
            {SOORTEN.map((s) => (
              <option key={s} value={s}>
                {SOORT_LABEL[s]}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
        Standaard werkzaamheid op de offerte
        <select name="standaard_zin" defaultValue={v?.standaard_zin ?? groep?.standaard_zin ?? ""} className={invoer}>
          <option value="">(geen)</option>
          {ZINNETJES.map((z) => (
            <option key={z} value={z}>{z}</option>
          ))}
        </select>
        <span className="text-xs font-normal text-gray-500">
          Komt vóór de omschrijving als je een artikel uit deze groep in een offerte zet, bijv. &quot;Leveren en plaatsen Douglas paal&quot;.
        </span>
      </label>

      {groep && (
        <label className="flex items-start gap-3 text-sm text-gray-700">
          <input type="checkbox" name="toepassen" className="mt-0.5 h-5 w-5 shrink-0 accent-merk-donker" />
          Deze opslag ook toepassen op alle artikelen in deze groep (met een inkoopprijs). De verkoopprijzen worden
          opnieuw uitgerekend.
        </label>
      )}

      {status.fout && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {status.fout}
        </p>
      )}
      {status.gelukt && (
        <p role="status" className="rounded-lg bg-merk-zacht px-3 py-2 text-sm text-merk-donker">
          {status.gelukt}
        </p>
      )}

      <button
        type="submit"
        disabled={bezig}
        className="rounded-lg bg-merk-donker py-2.5 font-semibold text-white hover:bg-merk-licht disabled:opacity-60"
      >
        {bezig ? "Bezig…" : groep ? "Opslaan" : "Groep toevoegen"}
      </button>
    </form>
  );
}
