"use client";

import { useState, useSyncExternalStore } from "react";

export const geenAbonnement = () => () => {};

// Kan dit apparaat een PDF delen (mail, WhatsApp)? Meestal alleen op telefoons.
let kanDelenUitkomst: boolean | null = null;
export function kanBestandDelen(): boolean {
  if (kanDelenUitkomst === null) {
    try {
      const test = new File([""], "test.pdf", { type: "application/pdf" });
      kanDelenUitkomst = typeof navigator.canShare === "function" && navigator.canShare({ files: [test] });
    } catch {
      kanDelenUitkomst = false;
    }
  }
  return kanDelenUitkomst;
}

// Fout met een eigen melding voor de gebruiker.
export class PdfFout extends Error {}

// Zet een bestand in de map Downloads.
export function bewaarBestand(inhoud: Blob, bestandsnaam: string) {
  const url = URL.createObjectURL(inhoud);
  const link = document.createElement("a");
  link.href = url;
  link.download = bestandsnaam;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

// Knoppen om een PDF te downloaden of (op de telefoon) te delen. maakPdf maakt de PDF pas als erop wordt getikt.
export default function PdfKnoppen({
  maakPdf,
  bestandsnaam,
  uitgeschakeld = false,
}: {
  maakPdf: () => Promise<Blob>;
  bestandsnaam: string;
  uitgeschakeld?: boolean;
}) {
  const [bezig, setBezig] = useState<"downloaden" | "delen" | null>(null);
  const [fout, setFout] = useState<string | null>(null);
  const kanDelen = useSyncExternalStore(geenAbonnement, kanBestandDelen, () => false);

  async function bestand(): Promise<File> {
    return new File([await maakPdf()], bestandsnaam, { type: "application/pdf" });
  }

  async function downloaden() {
    setFout(null);
    setBezig("downloaden");
    try {
      bewaarBestand(await bestand(), bestandsnaam);
    } catch (e) {
      setFout(e instanceof PdfFout ? e.message : "De PDF kon niet worden gemaakt. Probeer het opnieuw.");
    } finally {
      setBezig(null);
    }
  }

  async function delen() {
    setFout(null);
    setBezig("delen");
    try {
      await navigator.share({ files: [await bestand()], title: bestandsnaam.replace(/\.pdf$/, "") });
    } catch (e) {
      if (e instanceof PdfFout) setFout(e.message);
      else if (!(e instanceof DOMException && e.name === "AbortError")) setFout("Delen is niet gelukt. Probeer 'PDF downloaden'.");
    } finally {
      setBezig(null);
    }
  }

  const knop = "rounded-lg px-3 py-2 text-sm font-semibold disabled:opacity-50";
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={downloaden} disabled={uitgeschakeld || bezig !== null} className={`${knop} bg-merk-licht text-white hover:bg-merk-donker`}>
          {bezig === "downloaden" ? "PDF maken…" : "PDF downloaden"}
        </button>
        {kanDelen && (
          <button type="button" onClick={delen} disabled={uitgeschakeld || bezig !== null} className={`${knop} border border-merk-licht text-merk-donker hover:bg-merk-zacht`}>
            {bezig === "delen" ? "PDF maken…" : "PDF delen (mail, WhatsApp)"}
          </button>
        )}
      </div>
      {fout && <p role="alert" className="text-sm text-red-700">{fout}</p>}
    </div>
  );
}

export const logoBreedUrl = () => new URL("/logo-breed.png", window.location.origin).href; // zonder lege rand
