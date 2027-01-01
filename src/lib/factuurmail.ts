// De mail bij een factuur: ontvanger, onderwerp en tekst staan klaar in het mailprogramma.
// Met een mailto-link kan geen bijlage mee; daarvoor maakt maakEml een conceptmail met de PDF erin.
import type { Betaalconditie } from "./facturen";
import { toonDatum } from "./datum";
import { toonBedrag, type Centen } from "./geld";
import { AFZENDER_EMAIL, AFZENDER_NAAM } from "./huisstijl";

const BEGIN = `Beste {klant},

In de bijlage vindt u {soort} {nummer} van {datum}.

{betaling}

Heeft u vragen, neem dan gerust contact met ons op.

Met vriendelijke groet,

`;

export const STANDAARD_MAILTEKST = `${BEGIN}{naam}
{bedrijf}
{adres}
{email}
{telefoon}`;

// De tekst die bij Bedrijf is ingesteld. Leeg, of ongewijzigd de eerdere standaardtekst: de standaardtekst van nu.
export function mailtekst(eigen: string | null): string {
  const tekst = eigen?.replace(/\r\n/g, "\n").trim();
  return !tekst || tekst === `${BEGIN}{bedrijf}` ? STANDAARD_MAILTEKST : tekst;
}

export type MailGegevens = {
  isCredit: boolean;
  factuurnummer: string;
  datum: string;
  vervaldatum: string;
  betaalconditie: Betaalconditie;
  totaalIncl: Centen;
  klantNaam: string;
  bedrijfNaam: string;
  bedrijfAdres: string | null;
  bedrijfEmail: string | null;
  bedrijfTelefoon: string | null;
  iban: string | null;
};

// Dezelfde betaalzin als op de factuur-PDF.
export function betaalzin(g: Pick<MailGegevens, "betaalconditie" | "vervaldatum" | "totaalIncl" | "iban" | "bedrijfNaam" | "factuurnummer">): string {
  const wanneer = g.betaalconditie === "voor_aanvang" ? "vóór aanvang van de werkzaamheden" : `uiterlijk ${toonDatum(g.vervaldatum)}`;
  return `Wij verzoeken u vriendelijk het bedrag van ${toonBedrag(g.totaalIncl)} ${wanneer} over te maken${g.iban ? ` op rekening ${g.iban}` : ""} ten name van ${g.bedrijfNaam}, onder vermelding van factuurnummer ${g.factuurnummer}.`;
}

export function maakMail(g: MailGegevens, eigenTekst: string | null): { onderwerp: string; tekst: string } {
  const soort = g.isCredit ? "creditfactuur" : "factuur";
  const invullen: Record<string, string> = {
    klant: g.klantNaam,
    soort,
    nummer: g.factuurnummer,
    datum: toonDatum(g.datum),
    bedrag: toonBedrag(g.totaalIncl),
    betaling: g.isCredit ? `Het bedrag van ${toonBedrag(-g.totaalIncl)} wordt met u verrekend of aan u terugbetaald.` : betaalzin(g),
    naam: AFZENDER_NAAM,
    bedrijf: g.bedrijfNaam,
    adres: g.bedrijfAdres ?? "",
    email: g.bedrijfEmail || AFZENDER_EMAIL,
    telefoon: g.bedrijfTelefoon ?? "",
  };
  const tekst = mailtekst(eigenTekst)
    .split("\n")
    .filter((regel) => invullen[/^\{(\w+)\}$/.exec(regel.trim())?.[1] ?? ""] !== "") // geen lege regel voor een ontbrekend gegeven
    .join("\n")
    .replace(/\{(\w+)\}/g, (heel, naam: string) => invullen[naam] ?? heel);
  return { onderwerp: `${g.isCredit ? "Creditfactuur" : "Factuur"} ${g.factuurnummer} van ${g.bedrijfNaam}`, tekst };
}

export function mailtoLink(aan: string, { onderwerp, tekst }: { onderwerp: string; tekst: string }): string {
  return `mailto:${encodeURIComponent(aan).replace("%40", "@")}?subject=${encodeURIComponent(onderwerp)}&body=${encodeURIComponent(tekst.replace(/\n/g, "\r\n"))}`;
}

// ---------- Conceptmail met de PDF als bijlage (.eml), voor Outlook op de computer ----------

function base64(bytes: Uint8Array): string {
  let binair = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binair += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binair);
}

const regels76 = (tekst: string) => tekst.replace(/(.{76})(?=.)/g, "$1\r\n");

// Kopregel met letters als é: per stukje gecodeerd (RFC 2047, hooguit 75 tekens per stukje).
function kopregel(tekst: string): string {
  if (/^[\x20-\x7e]*$/.test(tekst)) return tekst;
  const stukken: string[] = [];
  let stuk = "";
  for (const teken of tekst) {
    if (new TextEncoder().encode(stuk + teken).length > 42) {
      stukken.push(stuk);
      stuk = "";
    }
    stuk += teken;
  }
  stukken.push(stuk);
  return stukken.map((s) => `=?UTF-8?B?${base64(new TextEncoder().encode(s))}?=`).join("\r\n ");
}

// "X-Unsent: 1" laat Outlook het bestand openen als nieuw, nog te versturen bericht.
export function maakEml(aan: string, mail: { onderwerp: string; tekst: string }, pdf: Uint8Array, bestandsnaam: string): string {
  const grens = "----=_TuinTotaal_Factuur_Bijlage";
  const schoon = (t: string) => t.replace(/[\r\n]+/g, " ").trim();
  const ascii = bestandsnaam.normalize("NFD").replace(/[^\x20-\x7e]/g, "").replace(/["\\]/g, "");
  const naam = encodeURIComponent(bestandsnaam).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  return [
    `From: ${kopregel(AFZENDER_NAAM)} <${AFZENDER_EMAIL}>`,
    `To: ${schoon(aan)}`,
    `Subject: ${kopregel(schoon(mail.onderwerp))}`,
    "X-Unsent: 1",
    "MIME-Version: 1.0",
    `Content-Type: multipart/mixed; boundary="${grens}"`,
    "",
    `--${grens}`,
    "Content-Type: text/plain; charset=utf-8",
    "Content-Transfer-Encoding: base64",
    "",
    regels76(base64(new TextEncoder().encode(mail.tekst.replace(/\r?\n/g, "\r\n")))),
    `--${grens}`,
    `Content-Type: application/pdf; name="${ascii}"`,
    "Content-Transfer-Encoding: base64",
    `Content-Disposition: attachment; filename="${ascii}"; filename*=UTF-8''${naam}`,
    "",
    regels76(base64(pdf)),
    `--${grens}--`,
    "",
  ].join("\r\n");
}
