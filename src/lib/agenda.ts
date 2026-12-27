// Agenda: afspraken per dag bij een project of een klant.

export type Afspraak = {
  id: string;
  datum: string;
  begintijd: string | null;
  notitie: string | null;
  project: {
    id: string;
    naam: string;
    projectnummer: string;
    adres: string | null;
    postcode: string | null;
    plaats: string | null;
    klant: { id: string; naam: string } | null;
  } | null;
  klant: { id: string; naam: string; adres: string | null; postcode: string | null; plaats: string | null } | null;
};

export const AFSPRAAK_VELDEN = `id, datum, begintijd, notitie,
  project:projecten(id, naam, projectnummer, adres, postcode, plaats, klant:klanten(id, naam)),
  klant:klanten(id, naam, adres, postcode, plaats)`;

// Wat er bij een afspraak in de lijst staat.
export function afspraakTitel(a: Afspraak): string {
  if (a.project) return a.project.klant ? `${a.project.klant.naam} · ${a.project.naam}` : a.project.naam;
  return a.klant?.naam ?? "Onbekend";
}

export function afspraakAdres(a: Afspraak): { adres: string | null; postcode: string | null; plaats: string | null } {
  if (a.project) return a.project;
  return a.klant ?? { adres: null, postcode: null, plaats: null };
}

export function afspraakLink(a: Afspraak): string {
  if (a.project) return `/projecten/${a.project.id}`;
  return a.klant ? `/klanten/${a.klant.id}` : "/agenda";
}

// Sorteren: eerst afspraken met een tijd (vroegste eerst), dan zonder tijd.
export function sorteerAfspraken(lijst: Afspraak[]): Afspraak[] {
  return [...lijst].sort((a, b) => (a.begintijd ?? "99").localeCompare(b.begintijd ?? "99"));
}
