// Werkbon: registraties per project (werkuren, artikelen, materieel).
// Uren worden achteraf ingevuld, altijd op hele kwartieren (geen start/stop-knop: bewuste keuze).

export type RegistratieSoort = "werkuren" | "artikel" | "materieel";
export type Job = "onderhoud" | "aanleg" | "meerwerk";

export type Registratie = {
  id: string;
  project_id: string;
  datum: string;
  soort: RegistratieSoort;
  job: Job;
  begintijd: string | null; // "08:00:00"
  eindtijd: string | null;
  pauze_minuten: number;
  totaal_minuten: number | null; // werkuren ingevuld als totaal (zonder begin/eind)
  minuten: number | null;
  medewerker_naam: string | null;
  prijsitem_id: string | null;
  omschrijving: string;
  aantal: number | string | null;
  eenheid: string | null;
  prijs: number | string | null;
  btw: number | null;
  notitie: string | null;
  status: "open" | "gefactureerd";
};

export const REGISTRATIE_VELDEN =
  "id, project_id, datum, soort, job, begintijd, eindtijd, pauze_minuten, totaal_minuten, minuten, medewerker_naam, prijsitem_id, omschrijving, aantal, eenheid, prijs, btw, notitie, status";

export const SOORT_LABEL: Record<RegistratieSoort, string> = {
  werkuren: "Werkuren",
  artikel: "Artikel",
  materieel: "Materieel",
};

export const JOB_LABEL: Record<Job, string> = {
  onderhoud: "Onderhoud",
  aanleg: "Aanleg (volgens offerte)",
  meerwerk: "Meerwerk",
};

export const JOB_KORT: Record<Job, string> = {
  onderhoud: "Onderhoud",
  aanleg: "Aanleg",
  meerwerk: "Meerwerk",
};

export const JOB_KLEUR: Record<Job, string> = {
  onderhoud: "bg-merk-zacht text-merk-donker",
  aanleg: "bg-blue-50 text-blue-700",
  meerwerk: "bg-amber-50 text-amber-800",
};

// Omschrijving van een urenregel, per job.
export const UREN_OMSCHRIJVING: Record<Job, string> = {
  onderhoud: "Uren onderhoud",
  aanleg: "Uren aanleg",
  meerwerk: "Uren meerwerk",
};

// Alle kwartieren van 05:00 tot en met 22:00.
export const KWARTIEREN: string[] = Array.from({ length: (22 - 5) * 4 + 1 }, (_, i) => {
  const minuten = 5 * 60 + i * 15;
  return `${String(Math.floor(minuten / 60)).padStart(2, "0")}:${String(minuten % 60).padStart(2, "0")}`;
});

export const PAUZES = [0, 15, 30, 45, 60, 75, 90, 120];

export function isKwartier(tijd: string): boolean {
  return /^([01]\d|2[0-3]):(00|15|30|45)$/.test(tijd);
}

export function tijdNaarMinuten(tijd: string): number {
  const [u, m] = tijd.split(":").map(Number);
  return u * 60 + m;
}

// Totaal uren zoals getypt ("6,5", "16", "6:30") → minuten, alleen hele kwartieren; anders null.
export function leesTotaalUren(invoer: string): number | null {
  const tekst = invoer.trim().replace(/\s*u(ur)?$/i, "");
  let minuten: number;
  const metDubbelepunt = /^(\d{1,2}):([0-5]\d)$/.exec(tekst);
  if (metDubbelepunt) {
    minuten = Number(metDubbelepunt[1]) * 60 + Number(metDubbelepunt[2]);
  } else if (/^\d{1,2}([.,]\d{1,2})?$/.test(tekst)) {
    minuten = Math.round(Number(tekst.replace(",", ".")) * 60);
  } else {
    return null;
  }
  return minuten > 0 && minuten % 15 === 0 && minuten <= 24 * 60 * 3 ? minuten : null;
}

// "08:00:00" → "08:00"
export function kortTijd(tijd: string | null): string {
  return tijd ? tijd.slice(0, 5) : "";
}

// 255 → "4:15 u"
export function toonDuur(minuten: number): string {
  const teken = minuten < 0 ? "-" : "";
  const abs = Math.abs(minuten);
  return `${teken}${Math.floor(abs / 60)}:${String(abs % 60).padStart(2, "0")} u`;
}

// Standaard-job bij een project: onderhoudsproject → onderhoud, aanlegproject → aanleg.
export function standaardJob(projectSoort: "onderhoud" | "aanleg"): Job {
  return projectSoort === "onderhoud" ? "onderhoud" : "aanleg";
}
