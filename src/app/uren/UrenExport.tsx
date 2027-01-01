"use client";

import { useState } from "react";
import PdfKnoppen, { logoBreedUrl } from "@/components/PdfKnoppen";
import { PdfFout } from "@/lib/pdfdelen";
import type { UrenRij } from "./UrenPdf";

// Uren van een gekozen periode downloaden: als PDF of als bestand voor Excel.
export default function UrenExport({ standaardVan, standaardTot }: { standaardVan: string; standaardTot: string }) {
  const [van, setVan] = useState(standaardVan);
  const [tot, setTot] = useState(standaardTot);
  const geldig = Boolean(van && tot && van <= tot);
  const adres = `/uren/export?van=${van}&tot=${tot}`;

  async function maakPdf(): Promise<Blob> {
    const antwoord = await fetch(`${adres}&als=json`);
    if (!antwoord.ok) throw new PdfFout(await antwoord.text());
    const rijen: UrenRij[] = await antwoord.json();
    if (rijen.length === 0) throw new PdfFout("Er zijn geen uren in deze periode.");
    const [{ pdf }, { default: UrenPdf }] = await Promise.all([import("@react-pdf/renderer"), import("./UrenPdf")]);
    return pdf(<UrenPdf rijen={rijen} van={van} tot={tot} logoUrl={logoBreedUrl()} />).toBlob();
  }

  const label = "flex flex-col gap-1 text-sm font-medium text-gray-700";
  const invoer = "w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-base";
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3">
        <label className={label}>
          Van
          <input type="date" value={van} onChange={(e) => setVan(e.target.value)} className={invoer} />
        </label>
        <label className={label}>
          Tot en met
          <input type="date" value={tot} onChange={(e) => setTot(e.target.value)} className={invoer} />
        </label>
      </div>
      {!geldig && <p className="text-sm text-amber-800">Kies een begin- en einddatum; de einddatum mag niet vóór de begindatum liggen.</p>}
      <PdfKnoppen versie={`${van} ${tot}`} bestandsnaam={`Uren ${van} tot ${tot}.pdf`} maakPdf={maakPdf} uitgeschakeld={!geldig} />
      {geldig && (
        <a href={adres} download className="self-start rounded-lg border border-merk-licht px-3 py-2 text-sm font-semibold text-merk-donker hover:bg-merk-zacht">
          Excel downloaden
        </a>
      )}
    </div>
  );
}
