// Werkuren invullen voor één of meer personen, elk met een eigen uurtarief uit de prijslijst.
import type { Prijsitem } from "./prijzen";
import { isKwartier, leesTotaalUren, PAUZES, tijdNaarMinuten, type Job } from "./registraties";

export type Tijden = {
  invoer: "tijden" | "totaal";
  begin: string;
  eind: string;
  pauze: number;
  totaal: string;
};

// Zoals het formulier het verstuurt: één per persoon.
export type UrenInvoer = Tijden & { naam: string; tarief_id: string }; // tarief_id "" = standaardtarief

export type UrenRegel = {
  naam: string | null;
  tarief_id: string | null;
  begintijd: string | null;
  eindtijd: string | null;
  pauze_minuten: number;
  totaal_minuten: number | null;
};

export type Persoon = { naam: string; tarief: Prijsitem };

const GEEN_NAAM = /(^|[^\p{L}])(uurtarief|uurloon|tarief|uur|uren|onderhoud|aanleg|meerwerk|en)(?=$|[^\p{L}])/giu;

// "Uurtarief Mark" → "Mark"; "Uurtarief onderhoud" → "" (geen persoon).
export function naamUitTarief(naam: string): string {
  let rest = naam;
  let vorige: string;
  do {
    vorige = rest;
    rest = rest.replace(GEEN_NAAM, "$1 ");
  } while (rest !== vorige);
  return rest.replace(/[^\p{L}\p{N}'’.\- ]/gu, " ").replace(/\s+/g, " ").replace(/^[-. ]+|[- ]+$/g, "");
}

// De personen uit de groep Uren, met het tarief dat bij deze job past.
// Heeft iemand aparte tarieven ("Mark onderhoud", "Mark aanleg"), dan kiest de job het juiste.
export function personenVoorJob(tarieven: Prijsitem[], job: Job): Persoon[] {
  const eigen = job === "onderhoud" ? /onderhoud/i : /aanleg/i;
  const ander = job === "onderhoud" ? /aanleg/i : /onderhoud/i;
  const score = (t: Prijsitem) => (eigen.test(t.naam) ? 2 : ander.test(t.naam) ? 0 : 1);
  const personen = new Map<string, Persoon>();
  for (const tarief of tarieven) {
    const naam = naamUitTarief(tarief.naam);
    if (!naam) continue;
    const huidig = personen.get(naam.toLowerCase());
    if (!huidig) personen.set(naam.toLowerCase(), { naam, tarief });
    else if (score(tarief) > score(huidig.tarief)) huidig.tarief = tarief;
  }
  return [...personen.values()];
}

// Controleert wat het formulier verstuurt. Bij een fout wordt niets opgeslagen.
export function leesUren(json: string): { regels: UrenRegel[]; fout: null } | { regels: null; fout: string } {
  const fout = (bericht: string) => ({ regels: null, fout: bericht });
  let invoer: unknown;
  try {
    invoer = JSON.parse(json);
  } catch {
    return fout("De uren konden niet worden gelezen. Vernieuw de pagina en probeer het opnieuw.");
  }
  if (!Array.isArray(invoer) || invoer.length === 0) return fout("Kies wie er heeft gewerkt.");
  if (invoer.length > 20) return fout("Vul maximaal 20 personen tegelijk in.");

  const regels: UrenRegel[] = [];
  for (const u of invoer as Partial<Record<keyof UrenInvoer, unknown>>[]) {
    const naam = String(u?.naam ?? "").trim().slice(0, 100);
    const bij = invoer.length > 1 ? `${naam || "Iemand anders"}: ` : "";
    const tarief = String(u?.tarief_id ?? "");
    if (tarief && !/^[0-9a-f-]{36}$/i.test(tarief)) return fout(`${bij}kies een geldig uurtarief.`);
    const basis = { naam: naam || null, tarief_id: tarief || null };

    if (u?.invoer === "totaal") {
      const totaal = leesTotaalUren(String(u.totaal ?? ""));
      if (totaal === null) return fout(`${bij}Vul het totaal in op hele kwartieren, bijvoorbeeld 6,5 of 6,25 of 16.`);
      regels.push({ ...basis, begintijd: null, eindtijd: null, pauze_minuten: 0, totaal_minuten: totaal });
      continue;
    }
    const begin = String(u?.begin ?? "");
    const eind = String(u?.eind ?? "");
    const pauze = Number(u?.pauze ?? 0);
    if (!isKwartier(begin) || !isKwartier(eind)) return fout(`${bij}Kies een begin- en eindtijd.`);
    if (!PAUZES.includes(pauze)) return fout(`${bij}Kies een pauze.`);
    if (tijdNaarMinuten(eind) <= tijdNaarMinuten(begin)) return fout(`${bij}De eindtijd moet na de begintijd liggen.`);
    if (tijdNaarMinuten(eind) - tijdNaarMinuten(begin) <= pauze) return fout(`${bij}De pauze is langer dan de gewerkte tijd.`);
    regels.push({ ...basis, begintijd: begin, eindtijd: eind, pauze_minuten: pauze, totaal_minuten: null });
  }
  return { regels, fout: null };
}
