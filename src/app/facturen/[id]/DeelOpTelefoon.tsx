"use client";

import { useEffect, useState } from "react";
import { bewaarBestand } from "@/components/PdfKnoppen";
import { AFZENDER_EMAIL } from "@/lib/huisstijl";

// De factuur delen op de telefoon. De PDF wordt gemaakt vóórdat er op de knop kan worden getikt:
// een telefoon opent het deelmenu alleen als navigator.share() direct bij de tik wordt aangeroepen,
// dus daar mag geen wachttijd (await) voor staan.

type Stand = { fase: "maken" } | { fase: "mislukt"; reden: string } | { fase: "klaar"; bestand: File; kort: File; url: string; blokkade: string | null };

const foutnaam = (e: unknown) => (e instanceof Error || e instanceof DOMException ? e.name : "onbekende fout");

// Browsers zeggen bij een weigering niet waarom. Dit laat zien wat er aan de hand was (zonder klantgegevens).
function technisch(e: unknown, data: ShareData, actief: boolean | undefined, simpel: boolean): string {
  const ja = (x: boolean | undefined) => (x === undefined ? "onbekend" : x ? "ja" : "nee");
  return [
    `${foutnaam(e)}: ${e instanceof Error || e instanceof DOMException ? e.message : ""}`,
    `manier: ${simpel ? "alleen PDF" : "PDF met tekst"}`,
    `https: ${ja(window.isSecureContext)}`,
    `tik herkend: ${ja(actief)}`,
    `mag delen: ${ja(navigator.canShare(data))}`,
    `grootte: ${Math.round((data.files?.[0]?.size ?? 0) / 1024)} kB`,
    `als app geopend: ${ja(window.matchMedia?.("(display-mode: standalone)").matches)}`,
    navigator.userAgent,
  ].join(" | ");
}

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
  const [simpel, setSimpel] = useState(false); // na een weigering: alleen de PDF, met een korte bestandsnaam
  const [details, setDetails] = useState<string | null>(null);
  const [melding, setMelding] = useState<{ tekst: string; fout?: boolean } | null>(null);

  useEffect(() => {
    let gestopt = false;
    let url: string | null = null;
    maakPdf()
      .then((blob) => {
        if (gestopt) return;
        const bestand = new File([blob], bestandsnaam, { type: "application/pdf" });
        const kort = new File([blob], `${bestandsnaam.replace(/\.pdf$/, "").split(" - ")[0].replace(/[^A-Za-z0-9]+/g, "-")}.pdf`, { type: "application/pdf" });
        url = URL.createObjectURL(bestand);
        setStand({ fase: "klaar", bestand, kort, url, blokkade: waaromNietDelen(bestand) });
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

  function delen(stand: { bestand: File; kort: File }) {
    const data: ShareData = simpel ? { files: [stand.kort] } : { files: [stand.bestand], title: mail.onderwerp, text: mail.tekst };
    const actief = navigator.userActivation?.isActive;
    // Direct bij de tik: hier geen wachttijd (await) vóór zetten.
    navigator.share(data).then(
      () => {
        setMelding(null);
        setDetails(null);
      },
      (e) => {
        if (foutnaam(e) === "AbortError") return; // zelf gesloten
        setDetails(technisch(e, data, actief, simpel));
        setSimpel(true);
        setMelding({
          tekst: simpel
            ? "Delen lukt op deze telefoon niet. Tik op ‘PDF openen’ en deel de PDF vanuit dat scherm, of download hem en voeg hem zelf toe in Outlook."
            : "De telefoon weigerde het delen. Tik nog een keer op Delen: de app probeert het dan met alleen de PDF.",
          fout: true,
        });
      },
    );
  }

  function kopieer(tekst: string, gelukt: string) {
    const mislukt = () => setMelding({ tekst: `Kopiëren is niet gelukt. Neem dit zelf over: ${tekst}`, fout: true });
    if (!navigator.clipboard) return mislukt();
    navigator.clipboard.writeText(tekst).then(() => setMelding({ tekst: gelukt }), mislukt);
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
            onClick={() => klaar && delen(klaar)}
            className="rounded-lg bg-merk-donker px-4 py-3 font-semibold text-white hover:bg-merk-licht disabled:opacity-50"
          >
            {klaar ? "Delen" : "PDF wordt klaargezet…"}
          </button>
          <p className="text-xs text-gray-500">Kies in het deelmenu Outlook. {simpel ? "Alleen de PDF gaat mee; de mailtekst kun je kopiëren en plakken." : "De PDF en de tekst gaan mee."} Verstuur vanaf {AFZENDER_EMAIL}.</p>
        </>
      )}
      {email && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-gray-600">
          <span>Aan: <strong className="break-all">{email}</strong></span>
          <button type="button" onClick={() => kopieer(email, "Adres gekopieerd. Plak het in Outlook bij ‘Aan’.")} className={grijs}>Adres kopiëren</button>
        </div>
      )}
      {simpel && (
        <button type="button" onClick={() => kopieer(mail.tekst, "Mailtekst gekopieerd. Plak hem in Outlook in het bericht.")} className={grijs}>Mailtekst kopiëren</button>
      )}
      {melding && (
        <p role={melding.fout ? "alert" : "status"} className={`rounded-lg px-3 py-2 text-sm ${melding.fout ? "bg-red-50 text-red-700" : "bg-merk-zacht text-merk-donker"}`}>
          {melding.tekst}
        </p>
      )}
      {details && <p className="rounded-lg bg-gray-50 p-2 text-xs break-words text-gray-500">Technische gegevens (maak hier een schermfoto van): {details}</p>}
      {klaar && (
        <div className="flex flex-wrap gap-2">
          <a href={klaar.url} target="_blank" rel="noopener" className={grijs}>PDF openen</a>
          <button type="button" onClick={() => bewaarBestand(klaar.bestand, bestandsnaam)} className={grijs}>PDF downloaden</button>
        </div>
      )}
    </div>
  );
}
