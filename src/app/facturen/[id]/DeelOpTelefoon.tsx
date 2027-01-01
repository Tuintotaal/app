"use client";

import { useEffect, useState } from "react";
import { bewaarBestand } from "@/components/PdfKnoppen";
import { AFZENDER_EMAIL } from "@/lib/huisstijl";

// De factuur delen op de telefoon. De PDF wordt gemaakt vóórdat er op de knop kan worden getikt:
// een telefoon opent het deelmenu alleen als navigator.share() direct bij de tik wordt aangeroepen,
// dus daar mag geen wachttijd (await) voor staan.

type Stand = { fase: "maken" } | { fase: "mislukt"; reden: string } | { fase: "klaar"; bestand: File; url: string; blokkade: string | null };

const foutnaam = (e: unknown) => (e instanceof Error || e instanceof DOMException ? e.name : "onbekende fout");

// Waarom delen hier niet kan, of null als het wel kan.
function waaromNietDelen(bestand: File): string | null {
  if (!window.isSecureContext) return "Delen kan hier niet: geen https. Open de app via het adres dat begint met https://.";
  if (typeof navigator.share !== "function" || typeof navigator.canShare !== "function") {
    return "Delen kan hier niet: deze browser heeft geen deelfunctie. Open de app in Chrome (Android) of Safari (iPhone).";
  }
  if (!navigator.canShare({ files: [bestand] })) return "Delen kan hier niet: deze browser kan geen PDF-bestanden delen.";
  return null;
}

export default function DeelOpTelefoon({
  maakPdf,
  bestandsnaam,
  email,
  mail,
}: {
  maakPdf: () => Promise<Blob>;
  bestandsnaam: string;
  email: string | null;
  mail: { onderwerp: string; tekst: string };
}) {
  const [stand, setStand] = useState<Stand>({ fase: "maken" });
  const [poging, setPoging] = useState(0);
  const [melding, setMelding] = useState<{ tekst: string; fout?: boolean } | null>(null);

  useEffect(() => {
    let gestopt = false;
    let url: string | null = null;
    maakPdf()
      .then((blob) => {
        if (gestopt) return;
        const bestand = new File([blob], bestandsnaam, { type: "application/pdf" });
        url = URL.createObjectURL(bestand);
        setStand({ fase: "klaar", bestand, url, blokkade: waaromNietDelen(bestand) });
      })
      .catch((e) => {
        if (!gestopt) setStand({ fase: "mislukt", reden: foutnaam(e) });
      });
    return () => {
      gestopt = true;
      if (url) URL.revokeObjectURL(url);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- een opgeslagen factuur verandert niet; alleen opnieuw na een mislukte poging
  }, [poging]);

  function delen(bestand: File) {
    // Direct bij de tik: hier niets vóór zetten.
    navigator.share({ files: [bestand], title: mail.onderwerp, text: mail.tekst }).then(
      () => setMelding(null),
      (e) => {
        const naam = foutnaam(e);
        if (naam === "AbortError") return; // zelf gesloten
        setMelding({ tekst: `Delen is niet gelukt (${naam}). Open of download de PDF hieronder en voeg hem zelf toe in Outlook.`, fout: true });
      },
    );
  }

  function kopieer(adres: string) {
    const mislukt = () => setMelding({ tekst: `Kopiëren is niet gelukt. Het adres is: ${adres}`, fout: true });
    if (!navigator.clipboard) return mislukt();
    navigator.clipboard.writeText(adres).then(() => setMelding({ tekst: "Adres gekopieerd. Plak het in Outlook bij ‘Aan’." }), mislukt);
  }

  const grijs = "rounded-lg border border-merk-licht px-3 py-2 text-sm font-semibold text-merk-donker hover:bg-merk-zacht";
  if (stand.fase === "mislukt") {
    return (
      <div className="flex flex-col gap-2">
        <p role="alert" className="text-sm text-red-700">De PDF kon niet worden gemaakt ({stand.reden}).</p>
        <button
          type="button"
          onClick={() => {
            setStand({ fase: "maken" });
            setPoging(poging + 1);
          }}
          className={grijs}
        >
          Opnieuw proberen
        </button>
      </div>
    );
  }

  const klaar = stand.fase === "klaar" ? stand : null;
  return (
    <div className="flex flex-col gap-3">
      {klaar?.blokkade ? (
        <p role="alert" className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">{klaar.blokkade}</p>
      ) : (
        <>
          <button
            type="button"
            disabled={!klaar}
            onClick={() => klaar && delen(klaar.bestand)}
            className="rounded-lg bg-merk-donker px-4 py-3 font-semibold text-white hover:bg-merk-licht disabled:opacity-50"
          >
            {klaar ? "Delen" : "PDF wordt klaargezet…"}
          </button>
          <p className="text-xs text-gray-500">Kies in het deelmenu Outlook. De PDF en de tekst gaan mee. Verstuur vanaf {AFZENDER_EMAIL}.</p>
        </>
      )}
      {email && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-gray-600">
          <span>Aan: <strong className="break-all">{email}</strong></span>
          <button type="button" onClick={() => kopieer(email)} className={grijs}>Adres kopiëren</button>
        </div>
      )}
      {melding && (
        <p role={melding.fout ? "alert" : "status"} className={`rounded-lg px-3 py-2 text-sm ${melding.fout ? "bg-red-50 text-red-700" : "bg-merk-zacht text-merk-donker"}`}>
          {melding.tekst}
        </p>
      )}
      {klaar && (
        <div className="flex flex-wrap gap-2">
          <a href={klaar.url} target="_blank" rel="noopener" className={grijs}>PDF openen</a>
          <button type="button" onClick={() => bewaarBestand(klaar.bestand, bestandsnaam)} className={grijs}>PDF downloaden</button>
        </div>
      )}
    </div>
  );
}
