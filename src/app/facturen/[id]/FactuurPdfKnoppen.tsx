"use client";

import Link from "next/link";
import { useRef, useState, useSyncExternalStore } from "react";
import PdfKnoppen, { bewaarBestand, geenAbonnement, kanBestandDelen, logoBreedUrl } from "@/components/PdfKnoppen";
import { AFZENDER_EMAIL } from "@/lib/huisstijl";
import { maakEml, mailtoLink } from "@/lib/factuurmail";
import type { FactuurPdfGegevens } from "./FactuurPdf";

const isTelefoon = () => /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

export default function FactuurPdfKnoppen({
  gegevens,
  bestandsnaam,
  klantId,
  email,
  mail,
}: {
  gegevens: Omit<FactuurPdfGegevens, "logoUrl">;
  bestandsnaam: string;
  klantId: string | null;
  email: string | null;
  mail: { onderwerp: string; tekst: string };
}) {
  const telefoon = useSyncExternalStore(geenAbonnement, isTelefoon, () => true);
  const kanDelen = useSyncExternalStore(geenAbonnement, kanBestandDelen, () => false);
  const klaarstaand = useRef<File | null>(null);
  const [bezig, setBezig] = useState(false);
  const [melding, setMelding] = useState<{ tekst: string; fout?: boolean } | null>(null);

  async function maakPdf(): Promise<Blob> {
    const [{ pdf }, { default: FactuurPdf }] = await Promise.all([import("@react-pdf/renderer"), import("./FactuurPdf")]);
    return pdf(<FactuurPdf gegevens={{ ...gegevens, logoUrl: logoBreedUrl() }} />).toBlob();
  }

  async function mailMetPdf(aan: string) {
    setMelding(null);
    setBezig(true);
    try {
      const bytes = new Uint8Array(await (await maakPdf()).arrayBuffer());
      const eml = maakEml(aan, mail, bytes, bestandsnaam);
      bewaarBestand(new Blob([eml], { type: "message/rfc822" }), bestandsnaam.replace(/\.pdf$/, ".eml"));
      setMelding({ tekst: "De mail is gedownload. Open het bestand (rechtsboven bij je downloads): Outlook opent met de mail en de PDF erin. Controleer en klik op Verzenden." });
    } catch {
      setMelding({ tekst: "De mail kon niet worden gemaakt. Probeer het opnieuw.", fout: true });
    } finally {
      setBezig(false);
    }
  }

  // Telefoon: deelmenu met de PDF en de tekst. Een ontvanger kan daar niet in mee, dus die gaat naar het klembord.
  async function deelMetPdf(aan: string) {
    setMelding(null);
    setBezig(true);
    let gekopieerd = false;
    try {
      const kopie = navigator.clipboard?.writeText(aan).then(() => true, () => false);
      klaarstaand.current ??= new File([await maakPdf()], bestandsnaam, { type: "application/pdf" });
      gekopieerd = (await kopie) ?? false;
      await navigator.share({ files: [klaarstaand.current], title: mail.onderwerp, text: mail.tekst });
      setMelding({ tekst: gekopieerd ? `Plak bij ‘Aan’ het adres ${aan}; het is al gekopieerd.` : `Vul bij ‘Aan’ in: ${aan}` });
    } catch (e) {
      const naam = e instanceof DOMException ? e.name : "";
      // De telefoon staat delen alleen kort na een tik toe; het maken van de PDF kan langer duren.
      if (naam === "NotAllowedError") setMelding({ tekst: "De PDF staat klaar. Tik nog een keer op de knop." });
      else if (naam !== "AbortError") setMelding({ tekst: "Delen is niet gelukt. Gebruik ‘Mail zonder bijlage’ en voeg de PDF zelf toe.", fout: true });
    } finally {
      setBezig(false);
    }
  }

  const metPdf = !telefoon || kanDelen;
  const knop = "rounded-lg px-3 py-2 text-sm font-semibold disabled:opacity-50";
  return (
    <div className="flex flex-col gap-3">
      <PdfKnoppen bestandsnaam={bestandsnaam} maakPdf={maakPdf} />

      <div className="flex flex-col gap-2 border-t border-gray-100 pt-3">
        {email ? (
          <>
            <p className="text-sm text-gray-600">Mailen naar <strong className="break-all">{email}</strong></p>
            <div className="flex flex-wrap gap-2">
              {metPdf && (
                <button type="button" onClick={() => (telefoon ? deelMetPdf(email) : mailMetPdf(email))} disabled={bezig} className={`${knop} bg-merk-donker text-white hover:bg-merk-licht`}>
                  {bezig ? "Mail maken…" : telefoon ? "✉ Mail met PDF" : "✉ Mail met PDF (Outlook)"}
                </button>
              )}
              <a
                href={mailtoLink(email, mail)}
                className={`${knop} ${!metPdf ? "bg-merk-donker text-white" : "border border-merk-licht text-merk-donker hover:bg-merk-zacht"}`}
              >
                ✉ {metPdf ? "Mail zonder bijlage" : "Mail openen"}
              </a>
            </div>
            <p className="text-xs text-gray-500">
              {telefoon && kanDelen
                ? `Kies Outlook; de PDF en de tekst gaan mee. Het adres van de klant is gekopieerd: plak het bij ‘Aan’. Verstuur vanaf ${AFZENDER_EMAIL}.`
                : telefoon
                ? "Ontvanger en tekst zijn al ingevuld. Download eerst de PDF en voeg die zelf toe als bijlage."
                : `Controleer in Outlook of bij ‘Van’ ${AFZENDER_EMAIL} staat. Bij ‘Mail zonder bijlage’ voeg je de PDF zelf toe.`}
            </p>
          </>
        ) : (
          <p className="text-sm text-amber-800">
            Deze klant heeft nog geen e-mailadres.{" "}
            {klantId && <Link href={`/klanten/${klantId}/bewerken`} className="font-medium underline">E-mailadres invullen</Link>}
          </p>
        )}
        {melding && (
          <p role={melding.fout ? "alert" : "status"} className={`rounded-lg px-3 py-2 text-sm ${melding.fout ? "bg-red-50 text-red-700" : "bg-merk-zacht text-merk-donker"}`}>
            {melding.tekst}
          </p>
        )}
      </div>
    </div>
  );
}
