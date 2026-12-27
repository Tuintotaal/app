// De offerte als PDF in de huisstijl van het bedrijf (A4).
// Wordt alleen in de browser geladen, op het moment dat de PDF wordt gemaakt.

import { KLEUR_DONKER, KLEUR_LICHT, KLEUR_ZACHT } from "@/lib/huisstijl";
import { Document, Image, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { toonDatum } from "@/lib/datum";
import { leesAantal, toonAantal, toonBedrag } from "@/lib/geld";
import { berekenTotalen, type KopInvoer, type RegelInvoer, type TuindeelInvoer } from "@/lib/offertes";

export type PdfBedrijf = {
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

export type PdfKlant = {
  naam: string;
  adres: string | null;
  postcode: string | null;
  plaats: string | null;
};

export type PdfProject = {
  naam: string;
  projectnummer: string;
  adres: string | null;
  postcode: string | null;
  plaats: string | null;
};

export type OffertePdfGegevens = {
  offertenummer: string;
  kop: KopInvoer;
  tuindelen: TuindeelInvoer[];
  bedrijf: PdfBedrijf;
  klant: PdfKlant | null;
  project: PdfProject | null;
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
  klant: { fontSize: 10 },
  meta: { width: 200 },
  metaRij: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 1.5 },
  metaLabel: { color: GRIJS },
  titel: { fontSize: 22, lineHeight: 1.2, fontFamily: "Helvetica-Bold", color: DONKER, marginBottom: 6 },
  betreft: { fontSize: 10, marginBottom: 12 },
  tekst: { marginBottom: 12 },
  tuindeelKop: { backgroundColor: DONKER, color: "white", fontFamily: "Helvetica-Bold", fontSize: 11, paddingVertical: 5, paddingHorizontal: 6, marginTop: 10 },
  // Onderdeel: naam links, bedrag (excl. btw) rechts; daaronder alleen aantal + omschrijving, geen prijzen.
  onderdeelKop: { flexDirection: "row", backgroundColor: ZACHT, color: DONKER, fontFamily: "Helvetica-Bold", paddingVertical: 4, paddingHorizontal: 6, marginTop: 8, marginBottom: 2 },
  regel: { flexDirection: "row", paddingVertical: 2, paddingHorizontal: 6 },
  kolAantal: { width: 62, color: "#374151" },
  kolOmschrijving: { flex: 1 },
  tekstregel: { flex: 1, fontFamily: "Helvetica-Oblique", color: "#4B5563" },
  tuindeelTotaal: { flexDirection: "row", justifyContent: "space-between", backgroundColor: ZACHT, paddingVertical: 5, paddingHorizontal: 6, marginTop: 4, fontFamily: "Helvetica-Bold", color: DONKER },
  totalen: { marginTop: 16, marginLeft: "auto", width: 250 },
  totaalRij: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 2.5 },
  totaalLijn: { borderTopWidth: 0.75, borderTopColor: "#D1D5DB", marginTop: 3, paddingTop: 4 },
  eindTotaal: { flexDirection: "row", justifyContent: "space-between", backgroundColor: DONKER, color: "white", fontFamily: "Helvetica-Bold", fontSize: 11, paddingVertical: 6, paddingHorizontal: 8, marginTop: 6 },
  akkoord: { marginTop: 28, flexDirection: "row", gap: 24 },
  akkoordVak: { flex: 1, borderTopWidth: 0.75, borderTopColor: "#9CA3AF", paddingTop: 4, color: GRIJS, fontSize: 8 },
  // Vaste breedte (A4 = 595 pt, min 2× 40 marge): met left én right verdwijnt de voet.
  voet: { position: "absolute", bottom: 24, left: 40, width: 515, borderTopWidth: 1.5, borderTopColor: LICHT, paddingTop: 6, fontSize: 7.5, lineHeight: 1.2, color: GRIJS },
});

const regels = (...delen: (string | null | undefined)[]) => delen.filter(Boolean) as string[];

export default function OffertePdf({ gegevens: g }: { gegevens: OffertePdfGegevens }) {
  const totalen = berekenTotalen(g.tuindelen);
  const b = g.bedrijf;
  const plaatsRegel = (x: { postcode: string | null; plaats: string | null }) =>
    regels(x.postcode, x.plaats).join("  ");

  const projectAdres = g.project ? regels(g.project.adres, plaatsRegel(g.project)).join(", ") : "";
  const klantAdres = g.klant ? regels(g.klant.adres, plaatsRegel(g.klant)).join(", ") : "";

  return (
    <Document title={`Offerte ${g.offertenummer}`} author={b.naam} creator={b.naam} producer={b.naam} language="nl">
      <Page size="A4" style={s.pagina}>
        {/* Voet op elke pagina */}
        {/* Let op (react-pdf 4.9): een rij (flexDirection row) of een paginanummer (render) in dit
            vaste blok laat de hele voet wegvallen. Daarom alleen tekst, zonder paginanummer. */}
        <View style={s.voet} fixed>
          <Text>
            {regels(b.naam, b.kvk && `KvK ${b.kvk}`, b.btw_nummer && `Btw ${b.btw_nummer}`, b.iban && `IBAN ${b.iban}`).join("  ·  ")}
          </Text>
        </View>

        {/* Kop: logo en bedrijfsgegevens */}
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

        {/* Klant en offertegegevens */}
        <View style={s.adresBlok}>
          <View style={s.klant}>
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
            <MetaRij label="Offertenummer" waarde={g.offertenummer} />
            <MetaRij label="Datum" waarde={toonDatum(g.kop.datum)} />
            {g.kop.geldig_tot && <MetaRij label="Geldig tot" waarde={toonDatum(g.kop.geldig_tot)} />}
            {g.project && <MetaRij label="Projectnummer" waarde={g.project.projectnummer} />}
          </View>
        </View>

        <Text style={s.titel}>Offerte</Text>
        {g.project && (
          <Text style={s.betreft}>
            Betreft: {g.project.naam}
            {projectAdres && projectAdres !== klantAdres ? `, ${projectAdres}` : ""}
          </Text>
        )}

        {g.kop.inleiding ? <Text style={s.tekst}>{g.kop.inleiding}</Text> : null}

        {/* Tuindelen, onderdelen en regels */}
        {g.tuindelen.map((td) => (
          <View key={td.key}>
            {td.onderdelen.length === 0 && <Text style={s.tuindeelKop}>{td.naam}</Text>}
            {td.onderdelen.map((od, oi) => {
              // Geen prijzen per regel: alleen wat de klant krijgt. Verborgen regels (bijv. uren) tellen wel mee.
              const [eerste, ...rest] = od.regels.filter((r) => r.tonen);
              return (
                <View key={od.key}>
                  {/* Koppen blijven altijd bij de eerste regel (geen losse kop onderaan een pagina). */}
                  <View wrap={false}>
                    {oi === 0 && <Text style={s.tuindeelKop}>{td.naam}</Text>}
                    <View style={s.onderdeelKop}>
                      <Text style={{ flex: 1 }}>{od.naam}</Text>
                      <Text>{toonBedrag(totalen.onderdeel.get(od.key) ?? 0)}</Text>
                    </View>
                    {eerste && <RegelRij regel={eerste} />}
                  </View>
                  {rest.map((r) => (
                    <RegelRij key={r.key} regel={r} />
                  ))}
                </View>
              );
            })}
            <View style={s.tuindeelTotaal} wrap={false}>
              <Text>Totaal {td.naam} excl. btw</Text>
              <Text>{toonBedrag(totalen.tuindeel.get(td.key) ?? 0)}</Text>
            </View>
          </View>
        ))}

        {/* Totalen */}
        <View style={s.totalen} wrap={false}>
          {g.tuindelen.length > 1 &&
            g.tuindelen.map((td) => (
              <View key={td.key} style={s.totaalRij}>
                <Text style={{ color: GRIJS }}>{td.naam}</Text>
                <Text>{toonBedrag(totalen.tuindeel.get(td.key) ?? 0)}</Text>
              </View>
            ))}
          <View style={[s.totaalRij, s.totaalLijn]}>
            <Text style={{ fontFamily: "Helvetica-Bold" }}>Totaal excl. btw</Text>
            <Text style={{ fontFamily: "Helvetica-Bold" }}>{toonBedrag(totalen.excl)}</Text>
          </View>
          {/* Btw per tarief, kort: "Btw 21%" en "Btw 9% (planten)" — zonder "over € …". */}
          {totalen.btw.map((bt) => (
            <View key={bt.tarief} style={s.totaalRij}>
              <Text style={{ color: GRIJS }}>
                Btw {bt.tarief}%{bt.tarief === 9 ? " (planten)" : ""}
              </Text>
              <Text>{toonBedrag(bt.btw)}</Text>
            </View>
          ))}
          <View style={s.eindTotaal}>
            <Text>Totaal incl. btw</Text>
            <Text>{toonBedrag(totalen.incl)}</Text>
          </View>
        </View>

        {g.kop.afsluiting ? <Text style={[s.tekst, { marginTop: 20 }]}>{g.kop.afsluiting}</Text> : null}

        {/* Akkoord */}
        <View wrap={false}>
          <Text style={{ marginTop: 16, fontFamily: "Helvetica-Bold", color: DONKER }}>Voor akkoord</Text>
          <View style={s.akkoord}>
            <Text style={s.akkoordVak}>Naam</Text>
            <Text style={s.akkoordVak}>Datum</Text>
            <Text style={s.akkoordVak}>Handtekening</Text>
          </View>
        </View>
      </Page>
    </Document>
  );
}

// Een regel op de offerte: aantal + eenheid en omschrijving, zonder prijs. Tekstregel: alleen "– tekst".
function RegelRij({ regel: r }: { regel: RegelInvoer }) {
  if (r.soort === "tekst") {
    return (
      <View style={s.regel} wrap={false}>
        <Text style={s.kolAantal} />
        <Text style={s.tekstregel}>– {r.omschrijving}</Text>
      </View>
    );
  }
  const aantal = leesAantal(r.aantal);
  return (
    <View style={s.regel} wrap={false}>
      <Text style={s.kolAantal}>
        {aantal == null ? r.aantal : toonAantal(aantal)} {r.eenheid}
      </Text>
      <Text style={s.kolOmschrijving}>{r.omschrijving}</Text>
    </View>
  );
}

function MetaRij({ label, waarde }: { label: string; waarde: string }) {
  return (
    <View style={s.metaRij}>
      <Text style={s.metaLabel}>{label}</Text>
      <Text>{waarde}</Text>
    </View>
  );
}
