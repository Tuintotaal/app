// Datums altijd in Nederlandse notatie en Nederlandse tijd.
// Rekenen met kale datums ("2026-12-18") gebeurt rond 12:00 UTC, zodat zomer- en wintertijd niet uitmaken.

const TIJDZONE = "Europe/Amsterdam";

// "2026-12-18" → "18-12-2026"
export function toonDatum(isoDatum: string | null): string {
  if (!isoDatum) return "—";
  const [jaar, maand, dag] = isoDatum.slice(0, 10).split("-");
  return `${dag}-${maand}-${jaar}`;
}

// Vandaag als "2026-12-18" (voor datumvelden), in Nederlandse tijd.
export function vandaagIso(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIJDZONE }).format(new Date());
}

function alsDatum(isoDatum: string): Date {
  return new Date(`${isoDatum.slice(0, 10)}T12:00:00Z`);
}

export function isIsoDatum(tekst: unknown): tekst is string {
  if (typeof tekst !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(tekst)) return false;
  const d = alsDatum(tekst);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === tekst; // 30 februari bestaat niet
}

// "2026-12-18" + 3 → "2026-12-21"
export function plusDagen(isoDatum: string, dagen: number): string {
  const d = alsDatum(isoDatum);
  d.setUTCDate(d.getUTCDate() + dagen);
  return d.toISOString().slice(0, 10);
}

// Maandag van de week waarin de datum valt.
export function maandagVan(isoDatum: string): string {
  const dag = alsDatum(isoDatum).getUTCDay(); // 0 = zondag
  return plusDagen(isoDatum, dag === 0 ? -6 : 1 - dag);
}

// ISO-weeknummer (week 1 = de week met de eerste donderdag van het jaar).
export function weeknummer(isoDatum: string): number {
  const donderdag = alsDatum(plusDagen(maandagVan(isoDatum), 3));
  const jan1 = new Date(Date.UTC(donderdag.getUTCFullYear(), 0, 1, 12));
  return Math.floor((donderdag.getTime() - jan1.getTime()) / 86_400_000 / 7) + 1;
}

const dagnaamOpmaak = new Intl.DateTimeFormat("nl-NL", { weekday: "long", timeZone: "UTC" });
const kortOpmaak = new Intl.DateTimeFormat("nl-NL", { day: "numeric", month: "short", timeZone: "UTC" });

// "2026-12-18" → "vrijdag"
export function dagnaam(isoDatum: string): string {
  return dagnaamOpmaak.format(alsDatum(isoDatum));
}

// "2026-12-18" → "18 dec."
export function korteDatum(isoDatum: string): string {
  return kortOpmaak.format(alsDatum(isoDatum));
}

// Aantal dagen van datum a tot datum b ("2026-12-01" → "2026-12-22" = 21).
export function dagenTussen(a: string, b: string): number {
  return Math.round((alsDatum(b).getTime() - alsDatum(a).getTime()) / 86_400_000);
}
