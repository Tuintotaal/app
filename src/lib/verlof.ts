// Verlof van medewerkers: vakantie- en atv-uren per kalenderjaar, in minuten op hele kwartieren.
import { dagenTussen, maandagVan, plusDagen } from "./datum";

export type VerlofSoort = "vakantie" | "atv";
export type VerlofStatus = "aangevraagd" | "goedgekeurd" | "afgewezen";

export type Verlof = {
  id: string;
  medewerker_id: string;
  soort: VerlofSoort;
  van: string;
  tot: string;
  minuten: number;
  status: VerlofStatus;
  notitie: string | null;
};

export const VERLOF_LABEL: Record<VerlofSoort, string> = { vakantie: "Vakantie", atv: "ATV" };
export const VERLOF_STATUS: Record<VerlofStatus, { label: string; kleur: string }> = {
  aangevraagd: { label: "Aangevraagd", kleur: "bg-amber-50 text-amber-800" },
  goedgekeurd: { label: "Goedgekeurd", kleur: "bg-merk-zacht text-merk-donker" },
  afgewezen: { label: "Afgewezen", kleur: "bg-gray-100 text-gray-600" },
};

// "200", "7,5" of "7.25" → minuten; alleen hele kwartieren, anders null.
export function leesVerlofUren(invoer: string): number | null {
  const tekst = invoer.trim().replace(",", ".");
  if (!/^\d{1,4}(\.\d{1,2})?$/.test(tekst)) return null;
  const minuten = Math.round(Number(tekst) * 60);
  return minuten % 15 === 0 ? minuten : null;
}

// 450 → "7,5"
export function toonUren(minuten: number): string {
  return new Intl.NumberFormat("nl-NL", { maximumFractionDigits: 2 }).format(minuten / 60);
}

// Werkdagen (maandag t/m vrijdag) van en met beide datums; feestdagen tellen gewoon mee.
export function werkdagen(van: string, tot: string): number {
  let aantal = 0;
  for (let i = 0; i <= dagenTussen(van, tot); i++) {
    const dag = plusDagen(van, i);
    if (dagenTussen(maandagVan(dag), dag) < 5) aantal++;
  }
  return aantal;
}

// Hoeveel verlof er van het saldo af gaat: alleen werkdagen, min de feestdagen, keer de uren per dag.
// Zaterdag en zondag tellen nooit mee.
export function berekenVerlof(
  van: string,
  tot: string,
  urenPerDag: string,
  feestdagen: number,
): { dagen: number; minuten: number; fout: null } | { fout: string } {
  const perDag = leesVerlofUren(urenPerDag);
  if (!perDag || perDag > 12 * 60) return { fout: "Vul de uren per werkdag in op hele kwartieren, bijvoorbeeld 8 of 7,5." };
  const werk = werkdagen(van, tot);
  if (werk === 0) return { fout: "In deze periode zitten geen werkdagen (maandag t/m vrijdag)." };
  if (!Number.isInteger(feestdagen) || feestdagen < 0) return { fout: "Vul een geldig aantal feestdagen in." };
  if (feestdagen >= werk) return { fout: "Er blijven geen werkdagen over. Controleer het aantal feestdagen." };
  const dagen = werk - feestdagen;
  return { dagen, minuten: dagen * perDag, fout: null };
}

const GEEN_NAAM = ["medewerker", "werknemer", "personeel"];
const woorden = (naam: string) => naam.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w && !GEEN_NAAM.includes(w));

// Bij welke medewerker horen uren op deze naam? Eerst precies dezelfde naam; anders dezelfde voornaam,
// waarbij de ene naam korter mag zijn ("Luc" en "Luc Jansen"), maar alleen als er dan één medewerker past.
// Twee personen in één naam ("Mark en Luc") horen bij niemand.
export function zoekMedewerker<T extends { naam: string }>(naam: string, medewerkers: T[]): T | null {
  const w = woorden(naam);
  if (w.length === 0) return null;
  const precies = medewerkers.find((m) => woorden(m.naam).join(" ") === w.join(" "));
  if (precies) return precies;
  if (/\sen\s|[&+,/]/i.test(naam)) return null;
  const past = medewerkers.filter((m) => {
    const mw = woorden(m.naam);
    return mw[0] === w[0] && (mw.every((x) => w.includes(x)) || w.every((x) => mw.includes(x)));
  });
  return past.length === 1 ? past[0] : null;
}

// Wat er over is: recht min goedgekeurd. Aangevraagd telt nog niet mee, maar wordt wel getoond.
export function berekenSaldo(recht: number, verlof: Verlof[], soort: VerlofSoort) {
  const som = (status: VerlofStatus) =>
    verlof.filter((v) => v.soort === soort && v.status === status).reduce((t, v) => t + v.minuten, 0);
  const opgenomen = som("goedgekeurd");
  return { recht, opgenomen, aangevraagd: som("aangevraagd"), over: recht - opgenomen };
}
