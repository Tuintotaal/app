// Rekenen met geld: altijd in hele centen (gehele getallen), nooit met kommagetallen.
// Zo ontstaan er geen afrondingsverschillen. Afronden: half naar boven (zoals Postgres round()).
// Bedragen zijn intern altijd excl. btw.

export type Centen = number;

const euro = new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR" });

// 1250 → "€ 12,50"
export function toonBedrag(centen: Centen): string {
  return euro.format(centen / 100);
}

// Deelt en rondt af op hele centen, half van nul af (gelijk aan Postgres round()).
function deelAfgerond(teller: number, noemer: number): number {
  const teken = Math.sign(teller) * Math.sign(noemer);
  const t = Math.abs(teller);
  const n = Math.abs(noemer);
  return teken * Math.floor((2 * t + n) / (2 * n));
}

// Getal uit de database (bijv. 12.5) → centen (1250).
export function decimaalNaarCenten(waarde: number | string | null): Centen | null {
  if (waarde === null || waarde === "") return null;
  return Math.round(Number(waarde) * 100);
}

// Centen → tekst voor de database ("12.50"), zonder kommagetal-fouten.
export function centenNaarDecimaal(centen: Centen): string {
  const teken = centen < 0 ? "-" : "";
  const abs = Math.abs(centen);
  return `${teken}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

// Leest een getal zoals de gebruiker het typt ("12,50", "12.50", "1.234,50", "€ 7", "-5")
// als geheel getal met het gegeven aantal decimalen (2 → centen, 3 → duizendsten).
// Geeft null bij een leeg veld en undefined als het geen geldig getal is.
function leesDecimaal(invoer: string, decimalen: number, negatief: boolean): number | null | undefined {
  let tekst = invoer.replace(/[€\s]/g, "");
  if (tekst === "") return null;
  let teken = 1;
  if (negatief && tekst.startsWith("-")) {
    teken = -1;
    tekst = tekst.slice(1);
  }
  if (tekst.includes(",")) tekst = tekst.replace(/\./g, "").replace(",", ".");
  if (!new RegExp(`^\\d+(\\.\\d{1,${decimalen}})?$`).test(tekst)) return undefined;
  const [heel, deel = ""] = tekst.split(".");
  const waarde = Number(heel) * 10 ** decimalen + Number(deel.padEnd(decimalen, "0"));
  return waarde === 0 ? 0 : teken * waarde;
}

// Bedrag (niet negatief) → centen.
export function leesBedrag(invoer: string): Centen | null | undefined {
  return leesDecimaal(invoer, 2, false);
}

// Bedrag dat ook negatief mag zijn (bijv. een korting) → centen.
export function leesBedragMetMin(invoer: string): Centen | null | undefined {
  return leesDecimaal(invoer, 2, true);
}

// Aantal ("2,5", "0,25", "-1") → duizendsten (2500, 250, -1000).
export function leesAantal(invoer: string): number | null | undefined {
  return leesDecimaal(invoer, 3, true);
}

// Duizendsten → tekst voor de database ("2.500").
export function duizendstenNaarDecimaal(duizendsten: number): string {
  const teken = duizendsten < 0 ? "-" : "";
  const abs = Math.abs(duizendsten);
  return `${teken}${Math.floor(abs / 1000)}.${String(abs % 1000).padStart(3, "0")}`;
}

// Getal uit de database (bijv. 2.5) → duizendsten (2500).
export function decimaalNaarDuizendsten(waarde: number | string): number {
  return Math.round(Number(waarde) * 1000);
}

const aantalOpmaak = new Intl.NumberFormat("nl-NL", { maximumFractionDigits: 3 });

// 2500 → "2,5"
export function toonAantal(duizendsten: number): string {
  return aantalOpmaak.format(duizendsten / 1000);
}

// Bedrag incl. btw terugrekenen naar excl. btw, afgerond op hele centen.
// Bijv. € 8.000,00 incl. 21% → € 6.611,57 excl. (+ € 1.388,43 btw = € 8.000,00).
export function inclNaarExcl(centenIncl: Centen, btwProcent: number): Centen {
  return deelAfgerond(centenIncl * 100, 100 + btwProcent);
}

// Btw over een bedrag excl. btw, afgerond op hele centen.
export function btwOver(centen: Centen, btwProcent: number): Centen {
  return deelAfgerond(centen * btwProcent, 100);
}

// Leest een percentage: "25", "12,5". Geeft honderdsten van een procent (12,5% → 1250).
export function leesPercentage(invoer: string): number | null | undefined {
  const centen = leesBedrag(invoer.replace("%", ""));
  return centen;
}

// Verkoopprijs = inkoopprijs × (1 + opslag%), afgerond op hele centen.
// opslag in honderdsten van een procent (25% → 2500).
export function verkoopprijs(inkoop: Centen, opslag: number): Centen {
  return deelAfgerond(inkoop * (10000 + opslag), 10000);
}

// Bedrag incl. btw, afgerond op hele centen (alleen om te tonen; facturen rekenen btw per tarief).
export function metBtw(centen: Centen, btwProcent: number): Centen {
  return deelAfgerond(centen * (100 + btwProcent), 100);
}

// Regelbedrag = aantal × prijs, afgerond op hele centen (PRD: afronden per regel).
// aantal in duizendsten (2,5 → 2500), zodat ook halve en kwart eenheden exact zijn.
export function regelbedrag(prijs: Centen, aantalDuizendsten: number): Centen {
  return deelAfgerond(prijs * aantalDuizendsten, 1000);
}
