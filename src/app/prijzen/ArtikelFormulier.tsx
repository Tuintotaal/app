"use client";

import { useActionState, useState } from "react";
import {
  centenNaarDecimaal,
  decimaalNaarCenten,
  leesBedrag,
  leesPercentage,
  metBtw,
  toonBedrag,
  verkoopprijs,
} from "@/lib/geld";
import { BTW_TARIEVEN, EENHEDEN, toonPercentage, type Prijsgroep, type Prijsitem } from "@/lib/prijzen";
import { artikelOpslaan, type FormulierStatus } from "./acties";

const invoer =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-3 text-base outline-none focus:border-merk-licht focus:ring-2 focus:ring-merk-licht/30 disabled:bg-gray-100 disabled:text-gray-500";

// Database-getal (12.5) → invoertekst ("12,50").
function alsInvoer(waarde: number | null): string {
  const centen = decimaalNaarCenten(waarde);
  return centen === null ? "" : centenNaarDecimaal(centen).replace(".", ",");
}

export default function ArtikelFormulier({
  groepen,
  artikel,
  groepId,
}: {
  groepen: Prijsgroep[];
  artikel?: Prijsitem;
  groepId?: string;
}) {
  const [status, actie, bezig] = useActionState<FormulierStatus, FormData>(artikelOpslaan, {});
  const v = status.velden;

  const startGroep = groepen.find((g) => g.id === (artikel?.groep_id ?? groepId)) ?? groepen[0];
  const [groep, setGroep] = useState(v?.groep_id || startGroep?.id || "");
  const [inkoop, setInkoop] = useState(v?.inkoopprijs ?? alsInvoer(artikel?.inkoopprijs ?? null));
  const [opslag, setOpslag] = useState(
    v?.opslag ?? (artikel ? toonPercentage(artikel.opslag) : toonPercentage(startGroep?.standaard_opslag ?? 0)),
  );
  const [verkoop, setVerkoop] = useState(v?.verkoopprijs ?? alsInvoer(artikel?.verkoopprijs ?? null));
  const [btw, setBtw] = useState(v?.btw ?? String(artikel?.btw ?? startGroep?.standaard_btw ?? 21));

  // Andere groep: btw van die groep overnemen; bij een nieuw artikel ook de standaard-opslag.
  function kiesGroep(id: string) {
    setGroep(id);
    const g = groepen.find((x) => x.id === id);
    if (!g) return;
    setBtw(String(g.standaard_btw));
    if (!artikel) setOpslag(toonPercentage(g.standaard_opslag));
  }

  // Live uitrekenen, met dezelfde regels als de database.
  const inkoopCenten = leesBedrag(inkoop);
  const opslagHonderdsten = leesPercentage(opslag);
  const metInkoop = inkoopCenten !== null && inkoopCenten !== undefined;
  const berekend =
    metInkoop && opslagHonderdsten !== undefined ? verkoopprijs(inkoopCenten, opslagHonderdsten ?? 0) : null;
  const verkoopCenten = metInkoop ? berekend : leesBedrag(verkoop);

  return (
    <form action={actie} className="flex flex-col gap-4">
      {artikel && <input type="hidden" name="id" value={artikel.id} />}

      <Veld label="Groep *">
        <select
          name="groep_id"
          value={groep}
          onChange={(e) => kiesGroep(e.target.value)}
          className={invoer}
        >
          {groepen.map((g) => (
            <option key={g.id} value={g.id}>
              {g.nummer} {g.naam}
            </option>
          ))}
        </select>
        {artikel && (
          <span className="text-xs font-normal text-gray-500">
            Code {artikel.code}.
            {groep !== artikel.groep_id && " Bij opslaan krijgt het artikel een nieuwe code in de gekozen groep."}
          </span>
        )}
      </Veld>

      <Veld label="Omschrijving *">
        <input
          name="naam"
          required
          autoComplete="off"
          placeholder="Bijvoorbeeld: Afvoeren groenafval"
          defaultValue={v?.naam ?? artikel?.naam ?? ""}
          className={invoer}
        />
      </Veld>

      <Veld label="Eenheid *">
        <select name="eenheid" defaultValue={v?.eenheid ?? artikel?.eenheid ?? "stuk"} className={invoer}>
          {EENHEDEN.map((e) => (
            <option key={e} value={e}>
              {e}
            </option>
          ))}
        </select>
      </Veld>

      <div className="grid grid-cols-2 gap-3">
        <Veld label="Inkoopprijs (€ excl.)">
          <input
            name="inkoopprijs"
            inputMode="decimal"
            autoComplete="off"
            placeholder="leeg = vaste prijs"
            value={inkoop}
            onChange={(e) => setInkoop(e.target.value)}
            className={invoer}
          />
        </Veld>
        <Veld label="Opslag (%)">
          <input
            name="opslag"
            inputMode="decimal"
            autoComplete="off"
            value={opslag}
            onChange={(e) => setOpslag(e.target.value)}
            disabled={!metInkoop}
            className={invoer}
          />
        </Veld>
      </div>

      <Veld label={metInkoop ? "Verkoopprijs (€ excl.), wordt uitgerekend" : "Verkoopprijs (€ excl.) *"}>
        {metInkoop ? (
          <>
            <input type="hidden" name="verkoopprijs" value="" />
            <input
              readOnly
              tabIndex={-1}
              value={berekend === null ? "" : toonBedrag(berekend)}
              className={`${invoer} bg-merk-zacht font-semibold text-merk-donker`}
            />
          </>
        ) : (
          <input
            name="verkoopprijs"
            inputMode="decimal"
            autoComplete="off"
            value={verkoop}
            onChange={(e) => setVerkoop(e.target.value)}
            className={invoer}
          />
        )}
      </Veld>

      <fieldset>
        <legend className="mb-1 text-sm font-medium text-gray-700">Btw *</legend>
        <div className="grid grid-cols-3 gap-3">
          {BTW_TARIEVEN.map((t) => (
            <label
              key={t}
              className="flex cursor-pointer items-center justify-center rounded-lg border border-gray-300 py-3 font-medium has-[:checked]:border-merk-donker has-[:checked]:bg-merk-donker has-[:checked]:text-white"
            >
              <input
                type="radio"
                name="btw"
                value={t}
                checked={btw === String(t)}
                onChange={() => setBtw(String(t))}
                className="sr-only"
              />
              {t}%
            </label>
          ))}
        </div>
      </fieldset>

      {verkoopCenten !== null && verkoopCenten !== undefined && (
        <p className="rounded-lg bg-merk-zacht px-3 py-2 text-sm text-merk-donker">
          Klant betaalt <strong>{toonBedrag(verkoopCenten)}</strong> excl. btw ={" "}
          <strong>{toonBedrag(metBtw(verkoopCenten, Number(btw)))}</strong> incl. {btw}% btw
        </p>
      )}

      <label className="flex items-center gap-3 text-sm font-medium text-gray-700">
        <input
          type="checkbox"
          name="favoriet"
          defaultChecked={v ? v.favoriet === "on" : (artikel?.favoriet ?? false)}
          className="h-5 w-5 accent-merk-donker"
        />
        Favoriet (staat bovenaan bij kiezen)
      </label>

      <Veld label="Notities">
        <textarea name="notities" rows={3} defaultValue={v?.notities ?? artikel?.notities ?? ""} className={invoer} />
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
