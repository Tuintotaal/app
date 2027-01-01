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

// Wat er over is: recht min goedgekeurd. Aangevraagd telt nog niet mee, maar wordt wel getoond.
export function berekenSaldo(recht: number, verlof: Verlof[], soort: VerlofSoort) {
  const som = (status: VerlofStatus) =>
    verlof.filter((v) => v.soort === soort && v.status === status).reduce((t, v) => t + v.minuten, 0);
  const opgenomen = som("goedgekeurd");
  return { recht, opgenomen, aangevraagd: som("aangevraagd"), over: recht - opgenomen };
}
