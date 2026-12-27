"use client";

import { useActionState } from "react";
import type { Klant } from "@/lib/klanten";
import { klantOpslaan, type FormulierStatus } from "./acties";

const invoer =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-3 text-base outline-none focus:border-merk-licht focus:ring-2 focus:ring-merk-licht/30";

export default function KlantFormulier({ klant }: { klant?: Klant }) {
  const [status, actie, bezig] = useActionState<FormulierStatus, FormData>(klantOpslaan, {});

  // Na een fout blijven de ingevulde gegevens staan.
  const waarde = (veld: keyof Klant) =>
    status.velden?.[veld] ?? (klant?.[veld] as string | null | undefined) ?? "";

  return (
    <form action={actie} className="flex flex-col gap-4">
      {klant && <input type="hidden" name="id" value={klant.id} />}

      <Veld label="Naam *">
        <input name="naam" required autoComplete="off" defaultValue={waarde("naam")} className={invoer} />
      </Veld>
      <Veld label="Adres (straat en huisnummer)">
        <input name="adres" autoComplete="off" defaultValue={waarde("adres")} className={invoer} />
      </Veld>
      <div className="grid grid-cols-[8rem_1fr] gap-3">
        <Veld label="Postcode">
          <input name="postcode" autoComplete="off" defaultValue={waarde("postcode")} className={invoer} />
        </Veld>
        <Veld label="Plaats">
          <input name="plaats" autoComplete="off" defaultValue={waarde("plaats")} className={invoer} />
        </Veld>
      </div>
      <Veld label="Telefoon">
        <input name="telefoon" type="tel" inputMode="tel" autoComplete="off" defaultValue={waarde("telefoon")} className={invoer} />
      </Veld>
      <Veld label="E-mail">
        <input name="email" type="email" inputMode="email" autoComplete="off" defaultValue={waarde("email")} className={invoer} />
      </Veld>
      <Veld label="Notities">
        <textarea name="notities" rows={4} defaultValue={waarde("notities")} className={invoer} />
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
