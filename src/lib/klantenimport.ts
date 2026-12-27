// Klanten inlezen uit een Excel-bestand (.xlsx). Dit gebeurt op het apparaat zelf:
// het bestand wordt niet geüpload, alleen de gecontroleerde klanten gaan naar de database.
import { strFromU8, unzipSync } from "fflate";

export type ImportKlant = {
  klantnummer: number | null; // null = de database geeft zelf een nummer
  naam: string;
  adres: string | null;
  postcode: string | null;
  plaats: string | null;
  telefoon: string | null;
  email: string | null;
  notities: string | null;
};

export type ImportRegel = {
  rij: number; // rijnummer in Excel
  klant: ImportKlant;
  overslaan: string | null; // reden om deze regel niet te importeren
  meldingen: string[];
};

export type BestaandeKlant = {
  klantnummer: number;
  naam: string;
  adres: string | null;
  postcode: string | null;
};

type Cel = { tekst: string; getal: boolean };
type Rij = { nummer: number; cellen: Map<number, Cel> };

export const MAX_IMPORT = 1000;

const KOPPEN = {
  debiteurnummer: ["debiteurnummer", "debiteurnr", "klantnummer", "klantnr"],
  bedrijfsnaam: ["bedrijfsnaam", "bedrijf"],
  achternaam: ["achternaam", "naam"],
  tussenvoegsel: ["tussenvoegsel", "tussenvoegsels"],
  voornaam: ["voornaam"],
  adres: ["adres"],
  postcode: ["postcode"],
  plaats: ["woonplaats", "plaats"],
  email: ["email", "emailadres"],
  telefoon: ["telefoonnummer", "telefoon"],
  btw: ["btwnummer", "btwnr"],
} as const;
type Kop = keyof typeof KOPPEN;

// ---------- Excel lezen ----------

function ontcijfer(xml: string): string {
  return xml
    .replace(/&#x([0-9a-f]+);/gi, (_, c) => String.fromCodePoint(parseInt(c, 16)))
    .replace(/&#(\d+);/g, (_, c) => String.fromCodePoint(Number(c)))
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/_x000D_/g, " ");
}

function attribuut(attributen: string, naam: string): string | null {
  const m = attributen.match(new RegExp(`(?:^|\\s)${naam}="([^"]*)"`));
  return m ? ontcijfer(m[1]) : null;
}

// Alle tekst uit de <t>-elementen (opgemaakte tekst bestaat uit meerdere stukken).
function tekstUit(xml: string): string {
  const zonderUitspraak = xml.replace(/<(?:\w+:)?rPh\b[\s\S]*?<\/(?:\w+:)?rPh>/g, "");
  return [...zonderUitspraak.matchAll(/<(?:\w+:)?t(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?t>/g)]
    .map((m) => ontcijfer(m[1]))
    .join("");
}

// "B12" → 2
function kolomNummer(verwijzing: string): number {
  let nummer = 0;
  for (const letter of verwijzing.replace(/[^A-Z]/g, "")) nummer = nummer * 26 + letter.charCodeAt(0) - 64;
  return nummer;
}

function leesBlad(xml: string, gedeeld: string[]): Rij[] {
  const rijen: Rij[] = [];
  let vorigeRij = 0;
  for (const r of xml.matchAll(/<(?:\w+:)?row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?row>)/g)) {
    const nummer = Number(attribuut(r[1], "r")) || vorigeRij + 1;
    vorigeRij = nummer;
    const cellen = new Map<number, Cel>();
    let vorigeKolom = 0;
    for (const c of (r[2] ?? "").matchAll(/<(?:\w+:)?c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g)) {
      const verwijzing = attribuut(c[1], "r");
      const kolom = verwijzing ? kolomNummer(verwijzing) : vorigeKolom + 1;
      vorigeKolom = kolom;
      const soort = attribuut(c[1], "t") ?? "n";
      const inhoud = c[2] ?? "";
      const waarde = ontcijfer(inhoud.match(/<(?:\w+:)?v(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?v>/)?.[1] ?? "");
      let tekst = waarde;
      if (soort === "s") tekst = gedeeld[Number(waarde)] ?? "";
      else if (soort === "inlineStr") tekst = tekstUit(inhoud);
      else if (soort === "e") tekst = "";
      else if (soort === "n" && waarde !== "") tekst = String(Number(waarde));
      tekst = tekst.replace(/\s+/g, " ").trim();
      if (tekst) cellen.set(kolom, { tekst, getal: soort === "n" });
    }
    if (cellen.size) rijen.push({ nummer, cellen });
  }
  return rijen;
}

function leesBladen(bestand: Uint8Array): Rij[][] {
  let delen: Record<string, Uint8Array>;
  try {
    delen = unzipSync(bestand, {
      filter: (f) => /^xl\/(workbook\.xml|sharedStrings\.xml|_rels\/workbook\.xml\.rels|worksheets\/[^/]+\.xml)$/.test(f.name),
    });
  } catch {
    throw new Error("Dit is geen geldig Excel-bestand (.xlsx).");
  }
  const lees = (naam: string) => (delen[naam] ? strFromU8(delen[naam]) : "");

  const gedeeld = [
    ...lees("xl/sharedStrings.xml").matchAll(/<(?:\w+:)?si\b[^>]*?(?:\/>|>([\s\S]*?)<\/(?:\w+:)?si>)/g),
  ].map((m) => tekstUit(m[1] ?? ""));

  // Tabbladen op de volgorde van Excel.
  const doelen = new Map<string, string>();
  for (const m of lees("xl/_rels/workbook.xml.rels").matchAll(/<(?:\w+:)?Relationship\b([^>]*)>/g)) {
    const doel = attribuut(m[1], "Target") ?? "";
    doelen.set(attribuut(m[1], "Id") ?? "", doel.startsWith("/") ? doel.slice(1) : `xl/${doel}`);
  }
  const bladen = [...lees("xl/workbook.xml").matchAll(/<(?:\w+:)?sheet\b([^>]*)>/g)]
    .map((m) => lees(doelen.get(attribuut(m[1], "r:id") ?? "") ?? ""))
    .filter(Boolean);
  if (bladen.length === 0) throw new Error("In dit bestand staat geen leesbaar tabblad.");
  return bladen.map((xml) => leesBlad(xml, gedeeld));
}

// ---------- Kolommen herkennen ----------

function vindKoppen(rijen: Rij[]): { index: number; kolommen: Partial<Record<Kop, number>> } | null {
  for (let index = 0; index < Math.min(rijen.length, 30); index++) {
    const kolommen: Partial<Record<Kop, number>> = {};
    for (const [kolom, cel] of rijen[index].cellen) {
      const tekst = cel.tekst.toLowerCase().replace(/[^a-z]/g, "");
      for (const kop of Object.keys(KOPPEN) as Kop[]) {
        if ((KOPPEN[kop] as readonly string[]).includes(tekst)) kolommen[kop] ??= kolom;
      }
    }
    const heeftNaam = kolommen.achternaam !== undefined || kolommen.bedrijfsnaam !== undefined;
    if (heeftNaam && Object.keys(kolommen).length >= 3) return { index, kolommen };
  }
  return null;
}

// ---------- Gegevens netjes maken ----------

// Excel laat bij getallen de 0 vooraan weg: 612345678 → 0612345678.
function maakTelefoon(cel: Cel | undefined): string | null {
  if (!cel) return null;
  if (cel.getal && /^[1-9]\d{8}$/.test(cel.tekst)) return `0${cel.tekst}`;
  if (cel.getal && /^31\d{9}$/.test(cel.tekst)) return `+${cel.tekst}`;
  return cel.tekst;
}

function maakPostcode(tekst: string | null): string | null {
  const m = tekst?.match(/^(\d{4})\s*([a-z]{2})$/i);
  return m ? `${m[1]} ${m[2].toUpperCase()}` : tekst;
}

const gelijk = (tekst: string | null) => (tekst ?? "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
const sleutel = (k: Pick<BestaandeKlant, "naam" | "adres" | "postcode">) =>
  [k.naam, k.adres, k.postcode].map(gelijk).join("|");

export function leesKlanten(bestand: Uint8Array, bestaand: BestaandeKlant[]): ImportRegel[] {
  let gevonden: { rijen: Rij[]; kolommen: Partial<Record<Kop, number>> } | null = null;
  for (const rijen of leesBladen(bestand)) {
    const koppen = vindKoppen(rijen);
    if (koppen) {
      gevonden = { rijen: rijen.slice(koppen.index + 1), kolommen: koppen.kolommen };
      break;
    }
  }
  if (!gevonden) {
    throw new Error("De rij met kopjes (zoals Achternaam, Adres en Postcode) is niet gevonden in dit bestand.");
  }

  const { rijen, kolommen } = gevonden;
  const nummers = new Map(bestaand.map((k) => [k.klantnummer, k.naam]));
  const bekend = new Set(bestaand.map(sleutel));
  const regels: ImportRegel[] = [];

  for (const rij of rijen) {
    const cel = (kop: Kop) => {
      const kolom = kolommen[kop];
      return kolom === undefined ? undefined : rij.cellen.get(kolom);
    };
    const tekst = (kop: Kop) => cel(kop)?.tekst ?? null;
    if (!(Object.keys(KOPPEN) as Kop[]).some((kop) => cel(kop))) continue;

    const meldingen: string[] = [];
    const notities: string[] = [];
    const persoon = [tekst("voornaam"), tekst("tussenvoegsel"), tekst("achternaam")].filter(Boolean).join(" ");
    const bedrijf = tekst("bedrijfsnaam");
    if (bedrijf && persoon && gelijk(bedrijf) !== gelijk(persoon)) notities.push(`Contactpersoon: ${persoon}`);
    if (tekst("btw")) notities.push(`Btw-nummer: ${tekst("btw")}`);

    let email = tekst("email");
    if (email && !/^[^\s@;,]+@[^\s@;,]+\.[^\s@;,]+$/.test(email)) {
      notities.push(`E-mail (nakijken): ${email}`);
      meldingen.push("E-mailadres klopt niet helemaal; staat bij de notities.");
      email = null;
    }

    const klant: ImportKlant = {
      klantnummer: null,
      naam: bedrijf || persoon,
      adres: tekst("adres"),
      postcode: maakPostcode(tekst("postcode")),
      plaats: tekst("plaats"),
      telefoon: maakTelefoon(cel("telefoon")),
      email,
      notities: null,
    };

    let overslaan: string | null = null;
    if (!klant.naam) overslaan = "Geen naam ingevuld";
    else if (bekend.has(sleutel(klant))) overslaan = "Staat al in de app of dubbel in de lijst";

    if (!overslaan) {
      bekend.add(sleutel(klant));
      const debiteur = tekst("debiteurnummer");
      if (debiteur) {
        const nummer = /^\d{1,9}$/.test(debiteur) ? Number(debiteur) : 0;
        if (nummer > 0 && !nummers.has(nummer)) {
          klant.klantnummer = nummer;
          nummers.set(nummer, klant.naam);
        } else {
          notities.push(`Oud debiteurnummer: ${debiteur}`);
          meldingen.push(
            nummer > 0
              ? `Nummer ${nummer} is al van ${nummers.get(nummer)}; krijgt een nieuw nummer.`
              : `Debiteurnummer "${debiteur}" kan niet worden gebruikt; krijgt een nieuw nummer.`,
          );
        }
      }
      klant.notities = notities.join("\n") || null;
    }
    regels.push({ rij: rij.nummer, klant, overslaan, meldingen });
  }

  if (regels.length === 0) throw new Error("Onder de kopjes staan geen klanten.");
  return regels;
}
