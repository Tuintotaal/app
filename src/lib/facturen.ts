// Facturen: regels samenstellen uit de werkbon en de offerte, en totalen uitrekenen.
// Bedragen in hele centen, aantallen in duizendsten (zie geld.ts). Alles excl. btw; btw per tarief.

import { toonDatum } from "./datum";
import {
  btwOver,
  decimaalNaarCenten,
  decimaalNaarDuizendsten,
  inclNaarExcl,
  leesAantal,
  leesBedragMetMin,
  regelbedrag,
  toonBedrag,
  type Centen,
} from "./geld";
import type { Registratie } from "./registraties";

// Wanneer er betaald moet worden: binnen de betaaltermijn, of vóór aanvang van de werkzaamheden.
export type Betaalconditie = "termijn" | "voor_aanvang";

export const BLOK = {
  offerte: "Volgens offerte",
  werk: "Werkzaamheden",
  meerwerk: "Meerwerk",
} as const;

export type FactuurRegel = {
  key: string;
  blok: string | null;
  omschrijving: string;
  aantal: number; // duizendsten
  eenheid: string | null;
  prijs: Centen; // per eenheid, excl. btw
  btw: number;
  offerte_id: string | null;
};

// Wat er van een offerte nog te factureren is, per btw-tarief.
export type OfferteDeel = {
  offerte_id: string;
  offertenummer: string;
  projectNaam: string;
  btw: number;
  totaal: Centen; // offertebedrag excl. btw bij dit tarief
  gefactureerd: Centen; // al gefactureerd (bijv. startnota)
};

export const resterend = (d: OfferteDeel): Centen => d.totaal - d.gefactureerd;

// Regels uit registraties: onderhoud → blok Werkzaamheden, meerwerk → blok Meerwerk.
// Registraties met job "aanleg" komen niet op de factuur (die vallen onder de offerte).
export function regelsUitWerkbon(registraties: Registratie[]): { regels: FactuurRegel[]; fout: string | null } {
  const regels: FactuurRegel[] = [];
  const gesorteerd = [...registraties].sort(
    (a, b) => a.datum.localeCompare(b.datum) || (a.begintijd ?? "").localeCompare(b.begintijd ?? ""),
  );
  for (const r of gesorteerd) {
    if (r.job === "aanleg") continue;
    const prijs = decimaalNaarCenten(r.prijs);
    if (prijs === null) {
      return { regels: [], fout: `Bij "${r.omschrijving}" op ${toonDatum(r.datum)} ontbreekt een prijs. Controleer de uurtarieven bij Bedrijfsgegevens.` };
    }
    const blok = r.job === "meerwerk" ? BLOK.meerwerk : BLOK.werk;
    if (r.soort === "werkuren") {
      regels.push({
        key: r.id,
        blok,
        omschrijving: `${r.omschrijving} ${toonDatum(r.datum)}${r.medewerker_naam ? ` (${r.medewerker_naam})` : ""}`,
        aantal: Math.round(((r.minuten ?? 0) * 1000) / 60), // kwartieren → exact (15 min = 0,25 uur)
        eenheid: "uur",
        prijs,
        btw: r.btw ?? 21,
        offerte_id: null,
      });
    } else {
      regels.push({
        key: r.id,
        blok,
        omschrijving: `${r.omschrijving} (${toonDatum(r.datum)})`,
        aantal: decimaalNaarDuizendsten(r.aantal ?? 0),
        eenheid: r.eenheid,
        prijs,
        btw: r.btw ?? 21,
        offerte_id: null,
      });
    }
  }
  return { regels, fout: null };
}

// Eén regel per offerte en btw-tarief, voor het gekozen bedrag.
export function regelVoorOfferte(deel: OfferteDeel, bedrag: Centen, meerdereTarieven: boolean): FactuurRegel {
  const volledig = bedrag === deel.totaal;
  const rest = bedrag === resterend(deel) && deel.gefactureerd > 0;
  const soort = volledig ? "Aanneemsom" : rest ? "Restant aanneemsom" : "Termijn aanneemsom";
  return {
    key: `${deel.offerte_id}-${deel.btw}`,
    blok: BLOK.offerte,
    omschrijving: `${soort} volgens offerte ${deel.offertenummer} (${deel.projectNaam})${meerdereTarieven ? `, deel ${deel.btw}% btw` : ""}`,
    aantal: 1000,
    eenheid: null,
    prijs: bedrag,
    btw: deel.btw,
    offerte_id: deel.offerte_id,
  };
}

// Losse factuur (bijv. startnota): regels zoals de gebruiker ze typt.
export type LosseRegelInvoer = {
  key: string;
  omschrijving: string;
  aantal: string;
  eenheid: string;
  prijs: string; // excl. of incl. btw, afhankelijk van inclBtw
  btw: number;
  offerte_id: string; // "" = hoort niet bij een offerte
};

export function regelsUitInvoer(
  invoer: LosseRegelInvoer[],
  inclBtw: boolean,
): { regels: FactuurRegel[]; fout: string | null } {
  const regels: FactuurRegel[] = [];
  for (const [i, r] of invoer.entries()) {
    const waar = `Regel ${i + 1}`;
    if (!r.omschrijving.trim()) return { regels, fout: `${waar}: vul een omschrijving in.` };
    const aantal = leesAantal(r.aantal);
    if (aantal == null || aantal === 0) return { regels, fout: `${waar}: het aantal klopt niet.` };
    const prijs = leesBedragMetMin(r.prijs);
    if (prijs == null) return { regels, fout: `${waar}: de prijs klopt niet.` };
    if (![0, 9, 21].includes(r.btw)) return { regels, fout: `${waar}: kies een btw-tarief.` };
    regels.push({
      key: r.key,
      blok: null,
      omschrijving: r.omschrijving.trim(),
      aantal,
      eenheid: r.eenheid.trim() || null,
      prijs: inclBtw ? inclNaarExcl(prijs, r.btw) : prijs,
      btw: r.btw,
      offerte_id: r.offerte_id || null,
    });
  }
  return { regels, fout: null };
}

// Controleert dat er per offerte en btw-tarief niet meer wordt gefactureerd dan het restant.
export function controleerOfferteRestant(regels: FactuurRegel[], delen: OfferteDeel[]): string | null {
  const opFactuur = new Map<string, Centen>();
  for (const r of regels) {
    if (!r.offerte_id) continue;
    const deel = delen.find((d) => d.offerte_id === r.offerte_id && d.btw === r.btw);
    if (!deel) return `De gekozen offerte heeft geen deel met ${r.btw}% btw.`;
    const k = `${r.offerte_id}-${r.btw}`;
    opFactuur.set(k, (opFactuur.get(k) ?? 0) + regelbedrag(r.prijs, r.aantal));
  }
  for (const [k, bedrag] of opFactuur) {
    const deel = delen.find((d) => `${d.offerte_id}-${d.btw}` === k)!;
    if (bedrag > resterend(deel)) {
      return `Bij offerte ${deel.offertenummer} (${deel.btw}% btw) is nog maar ${toonBedrag(resterend(deel))} excl. btw te factureren.`;
    }
  }
  return null;
}

// Volgorde van de blokken op de factuur.
export function sorteerOpBlok(regels: FactuurRegel[]): FactuurRegel[] {
  const volgorde = [BLOK.offerte, BLOK.werk, BLOK.meerwerk];
  const plek = (b: string | null) => (b === null ? -1 : volgorde.indexOf(b as (typeof volgorde)[number]));
  return [...regels].sort((a, b) => plek(a.blok) - plek(b.blok));
}

export type FactuurTotalen = {
  regel: Map<string, Centen>;
  blok: { naam: string | null; totaal: Centen }[];
  excl: Centen;
  btw: { tarief: number; grondslag: Centen; btw: Centen }[];
  incl: Centen;
};

export function factuurTotalen(regels: FactuurRegel[]): FactuurTotalen {
  const regel = new Map<string, Centen>();
  const blokken: { naam: string | null; totaal: Centen }[] = [];
  const perTarief = new Map<number, Centen>();
  let excl = 0;
  for (const r of regels) {
    const bedrag = regelbedrag(r.prijs, r.aantal);
    regel.set(r.key, bedrag);
    excl += bedrag;
    perTarief.set(r.btw, (perTarief.get(r.btw) ?? 0) + bedrag);
    const laatste = blokken.at(-1);
    if (laatste && laatste.naam === r.blok) laatste.totaal += bedrag;
    else blokken.push({ naam: r.blok, totaal: bedrag });
  }
  const btw = [...perTarief.entries()]
    .filter(([, g]) => g !== 0)
    .sort(([a], [b]) => b - a)
    .map(([tarief, grondslag]) => ({ tarief, grondslag, btw: btwOver(grondslag, tarief) }));
  return { regel, blok: blokken, excl, btw, incl: excl + btw.reduce((s, b) => s + b.btw, 0) };
}

// Label en kleur van de status, ook voor creditfacturen.
export type FactuurStatus = "open" | "betaald" | "vervallen" | "gecrediteerd";

export function statusWeergave(
  status: FactuurStatus,
  isCredit: boolean,
  vervaldatum: string,
  vandaag: string,
): { label: string; kleur: string } {
  if (status === "vervallen") return { label: "Vervallen", kleur: "bg-gray-100 text-gray-600" };
  if (status === "gecrediteerd") return { label: "Gecrediteerd", kleur: "bg-gray-100 text-gray-600" };
  if (isCredit) {
    return status === "betaald"
      ? { label: "Verrekend", kleur: "bg-merk-zacht text-merk-donker" }
      : { label: "Terug te betalen", kleur: "bg-blue-50 text-blue-700" };
  }
  if (status === "betaald") return { label: "Betaald", kleur: "bg-merk-zacht text-merk-donker" };
  return vervaldatum < vandaag
    ? { label: "Te laat", kleur: "bg-red-50 text-red-700" }
    : { label: "Open", kleur: "bg-amber-50 text-amber-800" };
}

// Database-regel → FactuurRegel.
export type FactuurregelRij = {
  id: string;
  volgorde: number;
  blok: string | null;
  omschrijving: string;
  aantal: number | string;
  eenheid: string | null;
  prijs: number | string;
  btw: number;
  offerte_id: string | null;
};

export function uitDatabase(rijen: FactuurregelRij[]): FactuurRegel[] {
  return [...rijen]
    .sort((a, b) => a.volgorde - b.volgorde)
    .map((r) => ({
      key: r.id,
      blok: r.blok,
      omschrijving: r.omschrijving,
      aantal: decimaalNaarDuizendsten(r.aantal),
      eenheid: r.eenheid,
      prijs: decimaalNaarCenten(r.prijs) ?? 0,
      btw: r.btw,
      offerte_id: r.offerte_id,
    }));
}
