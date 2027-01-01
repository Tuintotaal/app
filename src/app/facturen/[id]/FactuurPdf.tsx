// De factuur als PDF in de huisstijl van het bedrijf (A4).
// Wordt alleen in de browser geladen, op het moment dat de PDF wordt gemaakt.
// Bevat de wettelijke factuurgegevens: naam/adres beide partijen, KvK, btw-nummer,
// factuurnummer en -datum, omschrijving, aantal, prijs, btw per tarief en totalen.

import { KLEUR_DONKER, KLEUR_LICHT, KLEUR_ZACHT } from "@/lib/huisstijl";
import { Document, Image, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { toonDatum } from "@/lib/datum";
import { betaalzin } from "@/lib/factuurmail";
import { factuurTotalen, type Betaalconditie, type FactuurRegel } from "@/lib/facturen";
import { toonAantal, toonBedrag } from "@/lib/geld";

export type FactuurPdfGegevens = {
  documentTitel: string; // naam die een PDF-lezer bovenaan toont
  factuurnummer: string;
  datum: string;
  vervaldatum: string;
  betaalconditie: Betaalconditie;
  betreft: string | null;
  regels: FactuurRegel[];
  bedrijf: {
    naam: string;
    adres: string | null;
    postcode: string | null;
    plaats: string | null;
    telefoon: string | null;
    email: string | null;
    website: string | null;
    kvk: string | null;
    btw_nummer: string | null;
    iban: string | null;
  };
  klant: { naam: string; adres: string | null; postcode: string | null; plaats: string | null } | null;
  projectnummer: string | null;
  creditVoor: string | null; // factuurnummer als dit een creditfactuur is
  logoUrl: string;
};

const DONKER = KLEUR_DONKER;
const LICHT = KLEUR_LICHT;
const ZACHT = KLEUR_ZACHT;
const GRIJS = "#6B7280";

const s = StyleSheet.create({
  pagina: { paddingTop: 36, paddingBottom: 64, paddingHorizontal: 40, fontSize: 9, fontFamily: "Helvetica", color: "#1F2A17", lineHeight: 1.35 },
  kop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 24 },
  logo: { width: 260, height: 90, objectFit: "contain", objectPosition: "left top" }, // past zich aan de vorm van het logo aan
  bedrijf: { textAlign: "right", fontSize: 8.5, color: GRIJS },
  bedrijfNaam: { fontSize: 11, fontFamily: "Helvetica-Bold", color: DONKER, marginBottom: 2 },
  adresBlok: { flexDirection: "row", justifyContent: "space-between", marginBottom: 20 },
  meta: { width: 200 },
  metaRij: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 1.5 },
  titel: { fontSize: 22, lineHeight: 1.2, fontFamily: "Helvetica-Bold", color: DONKER, marginBottom: 6 },
  betreft: { fontSize: 10, marginBottom: 12 },
  blokKop: { backgroundColor: ZACHT, color: DONKER, fontFamily: "Helvetica-Bold", paddingVertical: 4, paddingHorizontal: 6, marginTop: 8 },
  tabelKop: { flexDirection: "row", borderBottomWidth: 0.75, borderBottomColor: LICHT, paddingVertical: 3, paddingHorizontal: 6, color: GRIJS, fontSize: 8 },
  regel: { flexDirection: "row", paddingVertical: 3, paddingHorizontal: 6, borderBottomWidth: 0.5, borderBottomColor: "#E5E7EB" },
  kolOmschrijving: { flex: 1, paddingRight: 8 },
  kolAantal: { width: 44, textAlign: "right" },
  kolEenheid: { width: 36, paddingLeft: 6 },
  kolPrijs: { width: 62, textAlign: "right" },
  kolBtw: { width: 32, textAlign: "right" },
  kolBedrag: { width: 66, textAlign: "right" },
  subtotaal: { flexDirection: "row", justifyContent: "flex-end", paddingVertical: 3, paddingHorizontal: 6 },
  totalen: { marginTop: 16, marginLeft: "auto", width: 250 },
  totaalRij: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 2.5 },
  totaalLijn: { borderTopWidth: 0.75, borderTopColor: "#D1D5DB", marginTop: 3, paddingTop: 4 },
  eindTotaal: { flexDirection: "row", justifyContent: "space-between", backgroundColor: DONKER, color: "white", fontFamily: "Helvetica-Bold", fontSize: 11, paddingVertical: 6, paddingHorizontal: 8, marginTop: 6 },
  betalen: { marginTop: 24, padding: 10, backgroundColor: ZACHT, borderLeftWidth: 3, borderLeftColor: LICHT },
  // Vaste breedte; alleen tekst (react-pdf 4.9 laat de voet anders wegvallen, zie OffertePdf).
  voet: { position: "absolute", bottom: 24, left: 40, width: 515, borderTopWidth: 1.5, borderTopColor: LICHT, paddingTop: 6, fontSize: 7.5, lineHeight: 1.2, color: GRIJS },
});

const regels = (...delen: (string | null | undefined)[]) => delen.filter(Boolean) as string[];
const plaatsRegel = (x: { postcode: string | null; plaats: string | null }) => regels(x.postcode, x.plaats).join("  ");

export default function FactuurPdf({ gegevens: g }: { gegevens: FactuurPdfGegevens }) {
  const b = g.bedrijf;
  const totalen = factuurTotalen(g.regels);
  const isCredit = g.creditVoor !== null;
  const titel = isCredit ? "Creditfactuur" : "Factuur";

  // Regels groeperen per blok (Volgens offerte, Werkzaamheden, Meerwerk).
  const blokken: { naam: string | null; regels: FactuurRegel[] }[] = [];
  for (const r of g.regels) {
    const laatste = blokken.at(-1);
    if (laatste && laatste.naam === r.blok) laatste.regels.push(r);
    else blokken.push({ naam: r.blok, regels: [r] });
  }

  return (
    <Document title={g.documentTitel} author={b.naam} creator={b.naam} producer={b.naam} language="nl">
      <Page size="A4" style={s.pagina}>
        <View style={s.voet} fixed>
          <Text>
            {regels(b.naam, b.kvk && `KvK ${b.kvk}`, b.btw_nummer && `Btw ${b.btw_nummer}`, b.iban && `IBAN ${b.iban}`).join("  ·  ")}
          </Text>
        </View>

        <View style={s.kop}>
          {/* eslint-disable-next-line jsx-a11y/alt-text -- PDF-afbeelding heeft geen alt */}
          <Image src={g.logoUrl} style={s.logo} />
          <View style={s.bedrijf}>
            <Text style={s.bedrijfNaam}>{b.naam}</Text>
            {regels(b.adres, plaatsRegel(b), b.telefoon, b.email, b.website).map((r) => (
              <Text key={r}>{r}</Text>
            ))}
          </View>
        </View>

        <View style={s.adresBlok}>
          <View style={{ fontSize: 10 }}>
            {g.klant && (
              <>
                <Text style={{ fontFamily: "Helvetica-Bold" }}>{g.klant.naam}</Text>
                {regels(g.klant.adres, plaatsRegel(g.klant)).map((r) => (
                  <Text key={r}>{r}</Text>
                ))}
              </>
            )}
          </View>
          <View style={s.meta}>
            <MetaRij label={isCredit ? "Creditnummer" : "Factuurnummer"} waarde={g.factuurnummer} vet />
            {isCredit && <MetaRij label="Voor factuur" waarde={g.creditVoor!} />}
            <MetaRij label="Datum" waarde={toonDatum(g.datum)} />
            {!isCredit &&
              (g.betaalconditie === "voor_aanvang" ? (
                <MetaRij label="Betalen" waarde="Vóór aanvang werk" />
              ) : (
                <MetaRij label="Vervaldatum" waarde={toonDatum(g.vervaldatum)} />
              ))}
            {g.projectnummer && <MetaRij label="Projectnummer" waarde={g.projectnummer} />}
            {b.kvk && <MetaRij label="KvK" waarde={b.kvk} />}
            {b.btw_nummer && <MetaRij label="Btw-nummer" waarde={b.btw_nummer} />}
          </View>
        </View>

        <Text style={s.titel}>{titel}</Text>
        {g.betreft && <Text style={s.betreft}>Betreft: {g.betreft}</Text>}

        {blokken.map((blok, bi) => {
          const [eerste, ...rest] = blok.regels;
          const subtotaal = blok.regels.reduce((som, r) => som + (totalen.regel.get(r.key) ?? 0), 0);
          return (
            <View key={`${blok.naam}-${bi}`}>
              {/* Kop blijft altijd bij de eerste regel. */}
              <View wrap={false}>
                {blok.naam && <Text style={s.blokKop}>{blok.naam}</Text>}
                <View style={s.tabelKop}>
                  <Text style={s.kolOmschrijving}>Omschrijving</Text>
                  <Text style={s.kolAantal}>Aantal</Text>
                  <Text style={s.kolEenheid}>Eenh.</Text>
                  <Text style={s.kolPrijs}>Prijs</Text>
                  <Text style={s.kolBtw}>Btw</Text>
                  <Text style={s.kolBedrag}>Bedrag</Text>
                </View>
                <RegelRij regel={eerste} bedrag={totalen.regel.get(eerste.key) ?? 0} />
              </View>
              {rest.map((r) => (
                <RegelRij key={r.key} regel={r} bedrag={totalen.regel.get(r.key) ?? 0} />
              ))}
              {blokken.length > 1 && (
                <View style={s.subtotaal} wrap={false}>
                  <Text style={{ color: GRIJS, marginRight: 12 }}>Subtotaal {blok.naam ?? ""}</Text>
                  <Text style={{ width: 66, textAlign: "right", fontFamily: "Helvetica-Bold" }}>{toonBedrag(subtotaal)}</Text>
                </View>
              )}
            </View>
          );
        })}

        <View style={s.totalen} wrap={false}>
          <View style={[s.totaalRij, s.totaalLijn]}>
            <Text style={{ fontFamily: "Helvetica-Bold" }}>Totaal excl. btw</Text>
            <Text style={{ fontFamily: "Helvetica-Bold" }}>{toonBedrag(totalen.excl)}</Text>
          </View>
          {totalen.btw.map((bt) => (
            <View key={bt.tarief} style={s.totaalRij}>
              <Text style={{ color: GRIJS }}>
                {bt.tarief}% btw over {toonBedrag(bt.grondslag)}
              </Text>
              <Text>{toonBedrag(bt.btw)}</Text>
            </View>
          ))}
          <View style={s.eindTotaal}>
            <Text>{isCredit ? "Totaal credit" : "Te betalen"}</Text>
            <Text>{toonBedrag(totalen.incl)}</Text>
          </View>
        </View>

        <View style={s.betalen} wrap={false}>
          {isCredit ? (
            <Text>
              Deze creditfactuur corrigeert factuur {g.creditVoor}. Het bedrag van {toonBedrag(-totalen.incl)} wordt met u verrekend of aan u
              terugbetaald. Heeft u factuur {g.creditVoor} nog niet betaald, dan hoeft u voor het gecrediteerde deel niets te betalen.
            </Text>
          ) : (
            <Text>{betaalzin({ ...g, totaalIncl: totalen.incl, iban: b.iban, bedrijfNaam: b.naam })}</Text>
          )}
        </View>
      </Page>
    </Document>
  );
}

function RegelRij({ regel: r, bedrag }: { regel: FactuurRegel; bedrag: number }) {
  return (
    <View style={s.regel} wrap={false}>
      <Text style={s.kolOmschrijving}>{r.omschrijving}</Text>
      <Text style={s.kolAantal}>{toonAantal(r.aantal)}</Text>
      <Text style={s.kolEenheid}>{r.eenheid ?? ""}</Text>
      <Text style={s.kolPrijs}>{toonBedrag(r.prijs)}</Text>
      <Text style={s.kolBtw}>{r.btw}%</Text>
      <Text style={s.kolBedrag}>{toonBedrag(bedrag)}</Text>
    </View>
  );
}

function MetaRij({ label, waarde, vet = false }: { label: string; waarde: string; vet?: boolean }) {
  return (
    <View style={s.metaRij}>
      <Text style={{ color: GRIJS }}>{label}</Text>
      <Text style={vet ? { fontFamily: "Helvetica-Bold" } : {}}>{waarde}</Text>
    </View>
  );
}
