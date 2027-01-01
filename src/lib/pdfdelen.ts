// Hulpjes voor de PDF-knoppen (alleen in de browser).
import { useSyncExternalStore } from "react";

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

export const geenAbonnement = () => () => {};

const isTelefoon = () =>
  /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

// true of false; null zolang het nog niet bekend is (op de server).
export const useTelefoon = (): boolean | null => useSyncExternalStore<boolean | null>(geenAbonnement, isTelefoon, () => null);
