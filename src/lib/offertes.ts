// Offertes: opbouw tuindeel → onderdeel → regel, en het rekenwerk daarvan.
// Alle bedragen excl. btw; elke regel afgerond op hele centen; subtotalen = som van afgeronde regels.

import {
  btwOver,
  centenNaarDecimaal,
  decimaalNaarCenten,
  decimaalNaarDuizendsten,
  leesAantal,
  leesBedragMetMin,
  regelbedrag,
  type Centen,
} from "./geld";

export type OfferteStatus = "concept" | "verstuurd" | "akkoord" | "afgewezen";

export const STATUS_LABEL: Record<OfferteStatus, string> = {
  concept: "Concept",
  verstuurd: "Verstuurd",
  akkoord: "Akkoord",
  afgewezen: "Afgewezen",
};

export const STATUS_KLEUR: Record<OfferteStatus, string> = {
  concept: "bg-gray-100 text-gray-700",
  verstuurd: "bg-blue-50 text-blue-700",
  akkoord: "bg-merk-zacht text-merk-donker",
  afgewezen: "bg-red-50 text-red-700",
};

// ---------- Invoer zoals in het scherm (teksten, zoals de gebruiker ze typt) ----------

export type RegelInvoer = {
  key: string;
  prijsitem_id: string | null;
  code: string | null; // alleen ter info in het scherm
  omschrijving: string;
  aantal: string;
  eenheid: string;
  prijs: string;
  btw: number;
  naarPrijslijstGroep: string | null; // handmatige regel ook aan de prijslijst toevoegen
  tonen: boolean; // false = telt mee in de prijs, maar staat niet op de PDF (bijv. uren)
  soort: RegelSoort;
};

// "regel" = normaal (aantal × prijs); "tekst" = alleen uitleg op de offerte, zonder aantal en prijs.
export type RegelSoort = "regel" | "tekst";

// Uren en afvoer staan standaard niet op de offerte: ze tellen mee in de prijs per onderdeel.
export const STANDAARD_VERBORGEN_SOORTEN = ["uren", "afvoer"];

export type OnderdeelInvoer = { key: string; naam: string; regels: RegelInvoer[] };
export type TuindeelInvoer = { key: string; naam: string; onderdelen: OnderdeelInvoer[] };

export type KopInvoer = {
  datum: string;
  geldig_tot: string;
  inleiding: string;
  afsluiting: string;
};

// ---------- Zoals het uit de database komt ----------

export type RegelRij = {
  id: string;
  volgorde: number;
  prijsitem_id: string | null;
  omschrijving: string;
  aantal: number | string;
  eenheid: string;
  prijs: number | string;
  btw: number;
  tonen: boolean;
  soort: RegelSoort;
};
export type OnderdeelRij = { id: string; naam: string; volgorde: number; regels: RegelRij[] };
export type TuindeelRij = { id: string; naam: string; volgorde: number; onderdelen: OnderdeelRij[] };

export const OFFERTE_INHOUD = `tuindelen:offerte_tuindelen(id, naam, volgorde,
  onderdelen:offerte_onderdelen(id, naam, volgorde,
    regels:offerteregels(id, volgorde, prijsitem_id, omschrijving, aantal, eenheid, prijs, btw, tonen, soort)))`;

const opVolgorde = <T extends { volgorde: number }>(lijst: T[]) =>
  [...lijst].sort((a, b) => a.volgorde - b.volgorde);

function getalAlsInvoer(waarde: string): string {
  return waarde.replace(".", ",");
}

// Database → invoer voor het scherm.
export function naarInvoer(tuindelen: TuindeelRij[], codes: Map<string, string>): TuindeelInvoer[] {
  return opVolgorde(tuindelen).map((td) => ({
    key: td.id,
    naam: td.naam,
    onderdelen: opVolgorde(td.onderdelen).map((od) => ({
      key: od.id,
      naam: od.naam,
      regels: opVolgorde(od.regels).map((r) => {
        const aantal = decimaalNaarDuizendsten(r.aantal);
        return {
          key: r.id,
          prijsitem_id: r.prijsitem_id,
          code: r.prijsitem_id ? (codes.get(r.prijsitem_id) ?? null) : null,
          omschrijving: r.omschrijving,
          aantal: new Intl.NumberFormat("nl-NL", { maximumFractionDigits: 3, useGrouping: false }).format(aantal / 1000),
          eenheid: r.eenheid,
          prijs: getalAlsInvoer(centenNaarDecimaal(decimaalNaarCenten(r.prijs) ?? 0)),
          btw: r.btw,
          naarPrijslijstGroep: null,
          tonen: r.tonen ?? true,
          soort: r.soort ?? "regel",
        };
      }),
    })),
  }));
}

// ---------- Rekenen ----------

export type BtwRegel = { tarief: number; grondslag: Centen; btw: Centen };

export type Totalen = {
  regel: Map<string, Centen | null>; // null = aantal of prijs klopt (nog) niet
  onderdeel: Map<string, Centen>;
  tuindeel: Map<string, Centen>;
  excl: Centen;
  btw: BtwRegel[];
  incl: Centen;
  onvolledig: boolean;
};

export function berekenTotalen(tuindelen: TuindeelInvoer[]): Totalen {
  const regel = new Map<string, Centen | null>();
  const onderdeel = new Map<string, Centen>();
  const tuindeel = new Map<string, Centen>();
  const perTarief = new Map<number, Centen>();
  let excl = 0;
  let onvolledig = false;

  for (const td of tuindelen) {
    let tdSom = 0;
    for (const od of td.onderdelen) {
      let odSom = 0;
      for (const r of od.regels) {
        if (r.soort === "tekst") continue; // tekstregel: geen bedrag
        const aantal = leesAantal(r.aantal);
        const prijs = leesBedragMetMin(r.prijs);
        if (aantal === null || aantal === undefined || prijs === null || prijs === undefined) {
          regel.set(r.key, null);
          onvolledig = true;
          continue;
        }
        const bedrag = regelbedrag(prijs, aantal);
        regel.set(r.key, bedrag);
        odSom += bedrag;
        perTarief.set(r.btw, (perTarief.get(r.btw) ?? 0) + bedrag);
      }
      onderdeel.set(od.key, odSom);
      tdSom += odSom;
    }
    tuindeel.set(td.key, tdSom);
    excl += tdSom;
  }

  const btw = [...perTarief.entries()]
    .filter(([, grondslag]) => grondslag !== 0)
    .sort(([a], [b]) => b - a)
    .map(([tarief, grondslag]) => ({ tarief, grondslag, btw: btwOver(grondslag, tarief) }));

  const incl = excl + btw.reduce((som, b) => som + b.btw, 0);
  return { regel, onderdeel, tuindeel, excl, btw, incl, onvolledig };
}
