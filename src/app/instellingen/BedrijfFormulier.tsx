"use client";

import { useActionState } from "react";
import { mailtekst } from "@/lib/factuurmail";
import { bedrijfOpslaan, type FormulierStatus } from "./acties";

export type Bedrijf = {
  naam: string;
  adres: string | null;
  postcode: string | null;
  plaats: string | null;
  telefoon: string | null;
  email: string | null;
  website: string | null;
  kvk: string | null;
  btw_nummer: string | null;
  iban: string | null;
  betaaltermijn_dagen: number;
  offerte_geldig_dagen: number;
  offerte_inleiding: string | null;
  offerte_afsluiting: string | null;
  factuur_mailtekst: string | null;
  uurtarief_onderhoud_id: string | null;
  uurtarief_aanleg_id: string | null;
};

export type UurtariefKeuze = { id: string; code: string; naam: string; prijs: string };

const invoer =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-base outline-none focus:border-merk-licht focus:ring-2 focus:ring-merk-licht/30";

export default function BedrijfFormulier({ bedrijf, uurtarieven }: { bedrijf: Bedrijf; uurtarieven: UurtariefKeuze[] }) {
  const [status, actie, bezig] = useActionState<FormulierStatus, FormData>(bedrijfOpslaan, {});

  const tekst = (naam: keyof Bedrijf, label: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
      {label}
      <input name={naam} defaultValue={String(bedrijf[naam] ?? "")} autoComplete="off" className={invoer} {...extra} />
    </label>
  );

  return (
    <form action={actie} className="flex flex-col gap-6">
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 text-lg font-semibold text-merk-donker">Bedrijf</legend>
        {tekst("naam", "Bedrijfsnaam *", { required: true })}
        {tekst("adres", "Adres (straat en huisnummer)")}
        <div className="grid grid-cols-[8rem_1fr] gap-3">
          {tekst("postcode", "Postcode")}
          {tekst("plaats", "Plaats")}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {tekst("telefoon", "Telefoon", { type: "tel" })}
          {tekst("email", "E-mail", { type: "email" })}
        </div>
        {tekst("website", "Website")}
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 text-lg font-semibold text-merk-donker">Voor op offertes en facturen</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {tekst("kvk", "KvK-nummer")}
          {tekst("btw_nummer", "Btw-nummer")}
        </div>
        {tekst("iban", "IBAN")}
        <div className="grid grid-cols-2 gap-3">
          {tekst("offerte_geldig_dagen", "Offerte geldig (dagen)", { inputMode: "numeric" })}
          {tekst("betaaltermijn_dagen", "Betaaltermijn factuur (dagen)", { inputMode: "numeric" })}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-lg font-semibold text-merk-donker">Uurtarieven werkbon</legend>
        <p className="text-sm text-gray-500">
          Welk artikel uit je prijslijst de prijs per uur bepaalt. Meerwerk gaat tegen het aanlegtarief.
        </p>
        {(["uurtarief_onderhoud_id", "uurtarief_aanleg_id"] as const).map((veld) => (
          <label key={veld} className="flex flex-col gap-1 text-sm font-medium text-gray-700">
            {veld === "uurtarief_onderhoud_id" ? "Uurtarief onderhoud" : "Uurtarief aanleg en meerwerk"}
            <select name={veld} defaultValue={bedrijf[veld] ?? ""} className={invoer}>
              <option value="">Geen</option>
              {uurtarieven.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.code} {u.naam} ({u.prijs} excl. btw)
                </option>
              ))}
            </select>
          </label>
        ))}
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-lg font-semibold text-merk-donker">Standaardteksten offerte</legend>
        <p className="text-sm text-gray-500">Worden ingevuld bij elke nieuwe offerte. Per offerte kun je ze nog aanpassen.</p>
        <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
          Inleiding (boven de regels)
          <textarea name="offerte_inleiding" rows={3} defaultValue={bedrijf.offerte_inleiding ?? ""} className={invoer} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
          Afsluiting (onder de totalen)
          <textarea name="offerte_afsluiting" rows={3} defaultValue={bedrijf.offerte_afsluiting ?? ""} className={invoer} />
        </label>
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-lg font-semibold text-merk-donker">Mail bij een factuur</legend>
        <p className="text-sm text-gray-500">
          De app vult dit zelf in: {"{klant}, {nummer}, {datum}, {bedrag}, {betaling}, {soort}, {naam}, {bedrijf}, {adres}, {email} en {telefoon}"}. Maak het vak leeg om de standaardtekst terug te krijgen.
        </p>
        <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
          Tekst
          <textarea name="factuur_mailtekst" rows={16} defaultValue={mailtekst(bedrijf.factuur_mailtekst)} className={invoer} />
        </label>
      </fieldset>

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
        className="rounded-lg bg-merk-donker py-3 font-semibold text-white hover:bg-merk-licht disabled:opacity-60"
      >
        {bezig ? "Bezig met opslaan…" : "Opslaan"}
      </button>
    </form>
  );
}
