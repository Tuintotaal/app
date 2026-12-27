"use client";

import Link from "next/link";
import { useState, useTransition, type ChangeEvent } from "react";
import { leesKlanten, MAX_IMPORT, type BestaandeKlant, type ImportRegel } from "@/lib/klantenimport";
import { klantenImporteren } from "./acties";

const MAX_BYTES = 5 * 1024 * 1024;

export default function ImportScherm({ bestaand }: { bestaand: BestaandeKlant[] }) {
  const [regels, setRegels] = useState<ImportRegel[] | null>(null);
  const [fout, setFout] = useState<string | null>(null);
  const [aantalKlaar, setAantalKlaar] = useState<number | null>(null);
  const [bezig, startTransition] = useTransition();

  async function kiesBestand(e: ChangeEvent<HTMLInputElement>) {
    const bestand = e.target.files?.[0];
    setRegels(null);
    setFout(null);
    if (!bestand) return;
    if (!bestand.name.toLowerCase().endsWith(".xlsx")) {
      setFout("Kies een Excel-bestand dat eindigt op .xlsx. Een ouder bestand kun je in Excel opslaan als .xlsx.");
      return;
    }
    if (bestand.size > MAX_BYTES) {
      setFout("Dit bestand is te groot (maximaal 5 MB).");
      return;
    }
    try {
      setRegels(leesKlanten(new Uint8Array(await bestand.arrayBuffer()), bestaand));
    } catch (oorzaak) {
      setFout(oorzaak instanceof Error ? oorzaak.message : "Het bestand kon niet worden gelezen.");
    }
  }

  const nieuw = regels?.filter((r) => !r.overslaan) ?? [];
  const overgeslagen = regels?.filter((r) => r.overslaan) ?? [];
  const teVeel = nieuw.length > MAX_IMPORT;

  function importeren() {
    setFout(null);
    startTransition(async () => {
      try {
        const resultaat = await klantenImporteren(nieuw.map((r) => r.klant));
        if ("fout" in resultaat) setFout(resultaat.fout);
        else setAantalKlaar(resultaat.aantal);
      } catch {
        setFout("Geen verbinding. Kijk eerst bij Klanten of de lijst al is toegevoegd voordat je het opnieuw probeert.");
      }
    });
  }

  if (aantalKlaar !== null) {
    return (
      <div className="flex flex-col gap-4">
        <p role="status" className="rounded-lg bg-merk-zacht px-4 py-4 text-merk-donker">
          Gelukt! {aantalKlaar} {aantalKlaar === 1 ? "klant is" : "klanten zijn"} toegevoegd.
        </p>
        <Link href="/klanten" className="rounded-lg bg-merk-donker py-3 text-center font-semibold text-white">
          Naar de klanten
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <label className="flex flex-col gap-2 text-sm font-medium text-gray-700">
        Kies je klantenlijst (Excel, .xlsx)
        <input
          type="file"
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          onChange={kiesBestand}
          disabled={bezig}
          className="w-full rounded-lg border border-gray-300 bg-white p-3 text-base file:mr-3 file:rounded-lg file:border-0 file:bg-merk-donker file:px-3 file:py-2 file:font-semibold file:text-white"
        />
      </label>
      {!regels && (
        <p className="text-sm text-gray-500">
          Je ziet eerst een voorbeeld. Er wordt pas iets opgeslagen als je op Importeren tikt.
        </p>
      )}

      {fout && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {fout}
        </p>
      )}

      {regels && (
        <>
          <p className="rounded-lg bg-merk-zacht px-4 py-3 text-sm text-merk-donker">
            <strong>{nieuw.length}</strong> om te importeren
            {overgeslagen.length > 0 && <>, <strong>{overgeslagen.length}</strong> overgeslagen</>}
          </p>
          {teVeel && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              Importeer maximaal {MAX_IMPORT} klanten per keer. Verdeel de lijst over meer bestanden.
            </p>
          )}
          {nieuw.length > 0 && (
            <button
              type="button"
              onClick={importeren}
              disabled={bezig || teVeel}
              className="rounded-lg bg-merk-donker py-3 text-base font-semibold text-white transition hover:bg-merk-licht disabled:opacity-60"
            >
              {bezig ? "Bezig met importeren…" : `${nieuw.length} ${nieuw.length === 1 ? "klant" : "klanten"} importeren`}
            </button>
          )}
          {overgeslagen.length > 0 && <Lijst titel="Wordt overgeslagen" regels={overgeslagen} />}
          {nieuw.length > 0 && <Lijst titel="Wordt geïmporteerd" regels={nieuw} />}
        </>
      )}
    </div>
  );
}

function Lijst({ titel, regels }: { titel: string; regels: ImportRegel[] }) {
  return (
    <section>
      <h2 className="mb-1 font-semibold text-gray-900">{titel}</h2>
      <ul className="divide-y divide-gray-100">
        {regels.map(({ rij, klant, overslaan, meldingen }) => (
          <li key={rij} className="py-3 text-sm text-gray-500">
            <p className="font-semibold text-gray-900">
              {klant.naam || `Rij ${rij}`}
              {!overslaan && (
                <span className="font-normal text-gray-500"> · {klant.klantnummer ?? "nieuw nummer"}</span>
              )}
            </p>
            <p>{[klant.adres, klant.postcode, klant.plaats].filter(Boolean).join(", ") || "Geen adres"}</p>
            {(klant.telefoon || klant.email) && (
              <p className="break-words">{[klant.telefoon, klant.email].filter(Boolean).join(" · ")}</p>
            )}
            {klant.notities && <p className="whitespace-pre-line">{klant.notities}</p>}
            {[overslaan && `${overslaan} (rij ${rij})`, ...meldingen].filter(Boolean).map((tekst) => (
              <p key={String(tekst)} className="text-amber-700">{tekst}</p>
            ))}
          </li>
        ))}
      </ul>
    </section>
  );
}
