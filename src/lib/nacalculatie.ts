// Nacalculatie: alle uren en materialen van een project bij elkaar, excl. btw.
// Totalen zijn altijd de som van de afgeronde regels (zie geld.ts).
import { decimaalNaarCenten, decimaalNaarDuizendsten, regelbedrag, type Centen } from "./geld";
import type { Job, Registratie } from "./registraties";

export type NacalculatieInvoer = Pick<
  Registratie,
  "datum" | "soort" | "job" | "minuten" | "medewerker_naam" | "omschrijving" | "aantal" | "eenheid" | "prijs"
>;

export type Groep = {
  sleutel: string;
  naam: string;
  eenheid: string;
  aantal: number; // duizendsten
  prijs: Centen | null;
  bedrag: Centen;
};

export type Nacalculatie = {
  uren: Groep[];
  artikelen: Groep[];
  materieel: Groep[];
  minuten: number;
  totaalUren: Centen;
  totaalArtikelen: Centen;
  totaalMaterieel: Centen;
  totaal: Centen;
  perJob: { job: Job; minuten: number; bedrag: Centen }[];
  perDag: { datum: string; minuten: number; bedrag: Centen }[];
  zonderPrijs: number;
};

// Aantal in duizendsten; uren op kwartieren zijn altijd exact (15 min = 0,25 uur).
export function aantalVan(r: Pick<Registratie, "soort" | "minuten" | "aantal">): number {
  return r.soort === "werkuren" ? Math.round(((r.minuten ?? 0) * 1000) / 60) : decimaalNaarDuizendsten(r.aantal ?? 0);
}

export function berekenNacalculatie(registraties: NacalculatieInvoer[]): Nacalculatie {
  const groepen = { werkuren: new Map<string, Groep>(), artikel: new Map<string, Groep>(), materieel: new Map<string, Groep>() };
  const totaal = { werkuren: 0, artikel: 0, materieel: 0 };
  const dagen = new Map<string, { datum: string; minuten: number; bedrag: Centen }>();
  const jobs = new Map<Job, { job: Job; minuten: number; bedrag: Centen }>();
  let minuten = 0;
  let zonderPrijs = 0;

  for (const r of registraties) {
    const prijs = decimaalNaarCenten(r.prijs);
    if (prijs === null) zonderPrijs++;
    const aantal = aantalVan(r);
    const bedrag = regelbedrag(prijs ?? 0, aantal);
    const gewerkt = r.soort === "werkuren" ? (r.minuten ?? 0) : 0;
    const naam = r.soort === "werkuren" ? `${r.medewerker_naam?.trim() || "Zonder naam"} · ${r.omschrijving}` : r.omschrijving;
    const eenheid = r.soort === "werkuren" ? "uur" : (r.eenheid ?? "");

    const sleutel = JSON.stringify([naam, eenheid, prijs]);
    const groep = groepen[r.soort].get(sleutel) ?? { sleutel, naam, eenheid, aantal: 0, prijs, bedrag: 0 };
    groep.aantal += aantal;
    groep.bedrag += bedrag;
    groepen[r.soort].set(sleutel, groep);
    totaal[r.soort] += bedrag;
    minuten += gewerkt;

    const dag = dagen.get(r.datum) ?? { datum: r.datum, minuten: 0, bedrag: 0 };
    dag.minuten += gewerkt;
    dag.bedrag += bedrag;
    dagen.set(r.datum, dag);

    const job = jobs.get(r.job) ?? { job: r.job, minuten: 0, bedrag: 0 };
    job.minuten += gewerkt;
    job.bedrag += bedrag;
    jobs.set(r.job, job);
  }

  const lijst = (m: Map<string, Groep>) => [...m.values()].sort((a, b) => a.naam.localeCompare(b.naam, "nl"));
  return {
    uren: lijst(groepen.werkuren),
    artikelen: lijst(groepen.artikel),
    materieel: lijst(groepen.materieel),
    minuten,
    totaalUren: totaal.werkuren,
    totaalArtikelen: totaal.artikel,
    totaalMaterieel: totaal.materieel,
    totaal: totaal.werkuren + totaal.artikel + totaal.materieel,
    perJob: (["onderhoud", "aanleg", "meerwerk"] as const).flatMap((j) => jobs.get(j) ?? []),
    perDag: [...dagen.values()].sort((a, b) => b.datum.localeCompare(a.datum)),
    zonderPrijs,
  };
}
