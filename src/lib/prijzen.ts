// Gegevens rond de prijslijst. Bedragen uit de database zijn excl. btw.

export const EENHEDEN = ["stuk", "m²", "m¹", "m³", "kg", "ton", "zak", "doos", "dag", "uur"] as const;
export type Eenheid = (typeof EENHEDEN)[number];

export const BTW_TARIEVEN = [21, 9, 0] as const;

export type Prijsgroep = {
  id: string;
  nummer: string;
  naam: string;
  soort: GroepSoort;
  standaard_opslag: number;
  standaard_btw: number;
  standaard_zin: string | null; // bijv. "Leveren en plaatsen", vóór de omschrijving op de offerte
};

export type Prijsitem = {
  id: string;
  groep_id: string;
  code: string;
  naam: string;
  eenheid: Eenheid;
  inkoopprijs: number | null;
  opslag: number | null;
  verkoopprijs: number;
  btw: number;
  favoriet: boolean;
  notities: string | null;
};

export const GROEP_VELDEN = "id, nummer, naam, soort, standaard_opslag, standaard_btw, standaard_zin";
export const PRIJSITEM_VELDEN =
  "id, groep_id, code, naam, eenheid, inkoopprijs, opslag, verkoopprijs, btw, favoriet, notities";

// Volgorde waarin groepen worden getoond: eerst op soort, dan op groepsnummer.
export const SOORTEN = ["afvoer", "materiaal", "planten", "uren", "materieel"] as const;
export type GroepSoort = (typeof SOORTEN)[number];

export const SOORT_LABEL: Record<GroepSoort, string> = {
  afvoer: "Afvoer",
  materiaal: "Materiaal",
  planten: "Planten",
  uren: "Uren",
  materieel: "Materieel",
};

export function sorteerGroepen<T extends Pick<Prijsgroep, "soort" | "nummer">>(groepen: T[]): T[] {
  return [...groepen].sort(
    (a, b) =>
      SOORTEN.indexOf(a.soort) - SOORTEN.indexOf(b.soort) || a.nummer.localeCompare(b.nummer),
  );
}

// 12.5 → "12,5"
export function toonPercentage(waarde: number | null): string {
  if (waarde === null) return "";
  return String(Number(waarde)).replace(".", ",");
}

// Vaste zinnetjes voor offerteregels. Het gekozen zinnetje staat vóór de omschrijving.
export const ZINNETJES = [
  "Leveren en plaatsen",
  "Leveren en aanbrengen",
  "Leveren en leggen",
  "Leveren en planten",
  "Leveren en zaaien",
  "Leveren en aanleggen",
  "Leveren en installeren",
  "Leveren en verlijmen",
  "Leveren",
  "Plaatsen",
  "Aanbrengen",
  "Maken",
  "Verwijderen en afvoeren",
  "Afvoeren",
] as const;

// Welk vast zinnetje staat er nu vooraan de omschrijving? (langste eerst, zodat "Leveren en plaatsen" niet als "Leveren" telt)
export function huidigZinnetje(omschrijving: string): string {
  const tekst = omschrijving.trimStart().toLowerCase();
  return [...ZINNETJES].sort((a, b) => b.length - a.length).find((z) => tekst === z.toLowerCase() || tekst.startsWith(`${z.toLowerCase()} `)) ?? "";
}

// Vervangt het zinnetje vooraan de omschrijving (of zet er een voor; "" haalt het weg).
export function zetZinnetje(omschrijving: string, zin: string): string {
  const oud = huidigZinnetje(omschrijving);
  const rest = oud ? omschrijving.trimStart().slice(oud.length).trimStart() : omschrijving.trim();
  return zin ? `${zin} ${rest}`.trim() : rest;
}
