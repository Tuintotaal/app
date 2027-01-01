"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import PdfKnoppen, { bewaarBestand, geenAbonnement, kanBestandDelen, logoBreedUrl } from "@/components/PdfKnoppen";
import { AFZENDER_EMAIL } from "@/lib/huisstijl";
import { maakEml } from "@/lib/factuurmail";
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
  const klaarstaand = useRef<Promise<File> | null>(null);
  const [bezig, setBezig] = useState(false);
  const [melding, setMelding] = useState<{ tekst: string; fout?: boolean } | null>(null);

  async function maakPdf(): Promise<Blob> {
    const [{ pdf }, { default: FactuurPdf }] = await Promise.all([import("@react-pdf/renderer"), import("./FactuurPdf")]);
    return pdf(<FactuurPdf gegevens={{ ...gegevens, logoUrl: logoBreedUrl() }} />).toBlob();
  }

  // Eén keer maken en bewaren; bij een fout mag een volgende tik het opnieuw proberen.
  function deelbestand(): Promise<File> {
    klaarstaand.current ??= maakPdf().then(
      (b) => new File([b], bestandsnaam, { type: "application/pdf" }),
      (e) => {
        klaarstaand.current = null;
        throw e;
      },
    );
    return klaarstaand.current;
  }

  // Telefoon: de PDF alvast maken, want delen mag alleen kort na een tik.
  const vooraf = telefoon && kanDelen && Boolean(email);
  useEffect(() => {
    if (vooraf) deelbestand().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps -- alleen bij het openen
  }, [vooraf]);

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
      const bestand = await deelbestand();
      gekopieerd = (await kopie) ?? false;
      await navigator.share({ files: [bestand], title: mail.onderwerp, text: mail.tekst });
      setMelding({ tekst: gekopieerd ? `Plak bij ‘Aan’ het adres ${aan}; het is al gekopieerd.` : `Vul bij ‘Aan’ in: ${aan}` });
    } catch (e) {
      const naam = e instanceof DOMException ? e.name : "";
      // De telefoon staat delen alleen kort na een tik toe; het maken van de PDF kan langer duren.
      if (naam === "NotAllowedError") setMelding({ tekst: "De PDF staat klaar. Tik nog een keer op de knop." });
      else if (naam !== "AbortError") setMelding({ tekst: "Delen is niet gelukt. Probeer het opnieuw, of download de PDF en voeg hem zelf toe in Outlook.", fout: true });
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
            </div>
            <p className="text-xs text-gray-500">
              {!metPdf
                ? "Deze browser kan geen PDF meesturen. Download de PDF en voeg hem zelf toe in Outlook."
                : telefoon
                  ? `Kies in het deelmenu Outlook. De PDF en de tekst gaan mee. Het adres van de klant is gekopieerd: plak het bij ‘Aan’. Verstuur vanaf ${AFZENDER_EMAIL}.`
                  : `Controleer in Outlook of bij ‘Van’ ${AFZENDER_EMAIL} staat.`}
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
