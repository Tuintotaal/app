// Urenoverzicht als PDF (A4): per persoon de uren per dag, met totalen. Zonder bedragen.
// Wordt alleen in de browser geladen, op het moment dat de PDF wordt gemaakt.

import { Document, Image, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { dagnaam, toonDatum } from "@/lib/datum";
import { BEDRIJFSNAAM, KLEUR_DONKER, KLEUR_LICHT, KLEUR_ZACHT } from "@/lib/huisstijl";
import { JOB_KORT, kortTijd, toonDuur, type Registratie } from "@/lib/registraties";

export type UrenRij = Pick<
  Registratie,
  "datum" | "job" | "begintijd" | "eindtijd" | "pauze_minuten" | "minuten" | "medewerker_naam" | "notitie" | "status"
> & {
  project: { naam: string; projectnummer: string; klant: { naam: string } | null } | null;
};

const GRIJS = "#6B7280";

const s = StyleSheet.create({
  pagina: { paddingTop: 36, paddingBottom: 56, paddingHorizontal: 40, fontSize: 9, fontFamily: "Helvetica", color: "#1F2A17", lineHeight: 1.35 },
  logo: { width: 180, height: 60, objectFit: "contain", objectPosition: "left top", marginBottom: 16 },
  titel: { fontSize: 20, lineHeight: 1.2, fontFamily: "Helvetica-Bold", color: KLEUR_DONKER, marginBottom: 4 },
  periode: { fontSize: 10, color: GRIJS, marginBottom: 10 },
  persoon: { backgroundColor: KLEUR_ZACHT, color: KLEUR_DONKER, fontFamily: "Helvetica-Bold", fontSize: 10, paddingVertical: 4, paddingHorizontal: 6, marginTop: 12 },
  tabelKop: { flexDirection: "row", borderBottomWidth: 0.75, borderBottomColor: KLEUR_LICHT, paddingVertical: 3, paddingHorizontal: 6, color: GRIJS, fontSize: 8 },
  rij: { flexDirection: "row", paddingVertical: 3, paddingHorizontal: 6, borderBottomWidth: 0.5, borderBottomColor: "#E5E7EB" },
  datum: { width: 74 },
  tijd: { width: 66 },
  pauze: { width: 44 },
  soort: { width: 62 },
  project: { flex: 1, paddingRight: 8 },
  uren: { width: 48, textAlign: "right" },
  subtotaal: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 4, paddingHorizontal: 6, fontFamily: "Helvetica-Bold" },
  totaal: { flexDirection: "row", justifyContent: "space-between", backgroundColor: KLEUR_DONKER, color: "white", fontFamily: "Helvetica-Bold", fontSize: 11, paddingVertical: 6, paddingHorizontal: 8, marginTop: 18 },
  // Vaste breedte; alleen tekst (react-pdf 4.9 laat de voet anders wegvallen, zie OffertePdf).
  voet: { position: "absolute", bottom: 24, left: 40, width: 515, borderTopWidth: 1.5, borderTopColor: KLEUR_LICHT, paddingTop: 6, fontSize: 7.5, lineHeight: 1.2, color: GRIJS },
});

const som = (rijen: UrenRij[]) => rijen.reduce((t, r) => t + (r.minuten ?? 0), 0);

export default function UrenPdf({ rijen, van, tot, logoUrl }: { rijen: UrenRij[]; van: string; tot: string; logoUrl: string }) {
  const personen = new Map<string, UrenRij[]>();
  for (const r of rijen) {
    const naam = r.medewerker_naam?.trim() || "Zonder naam";
    personen.set(naam, [...(personen.get(naam) ?? []), r]);
  }
  const periode = van === tot ? toonDatum(van) : `${toonDatum(van)} t/m ${toonDatum(tot)}`;

  return (
    <Document title={`Urenoverzicht ${periode}`} author={BEDRIJFSNAAM} creator={BEDRIJFSNAAM} producer={BEDRIJFSNAAM} language="nl">
      <Page size="A4" style={s.pagina}>
        <View style={s.voet} fixed>
          <Text>{`${BEDRIJFSNAAM}  ·  Urenoverzicht ${periode}`}</Text>
        </View>
        {/* eslint-disable-next-line jsx-a11y/alt-text -- PDF-afbeelding heeft geen alt */}
        <Image src={logoUrl} style={s.logo} />
        <Text style={s.titel}>Urenoverzicht</Text>
        <Text style={s.periode}>{periode}</Text>

        {[...personen].sort(([a], [b]) => a.localeCompare(b, "nl")).map(([naam, eigen]) => (
          <View key={naam}>
            {/* Kop blijft altijd bij de eerste regel. */}
            <View wrap={false}>
              <Text style={s.persoon}>{naam}</Text>
              <View style={s.tabelKop}>
                <Text style={s.datum}>Datum</Text>
                <Text style={s.tijd}>Tijd</Text>
                <Text style={s.pauze}>Pauze</Text>
                <Text style={s.soort}>Soort werk</Text>
                <Text style={s.project}>Project</Text>
                <Text style={s.uren}>Uren</Text>
              </View>
              <Rij r={eigen[0]} />
            </View>
            {eigen.slice(1).map((r, i) => (
              <Rij key={i} r={r} />
            ))}
            <View style={s.subtotaal} wrap={false}>
              <Text>Totaal {naam}</Text>
              <Text>{toonDuur(som(eigen))}</Text>
            </View>
          </View>
        ))}

        <View style={s.totaal} wrap={false}>
          <Text>Totaal</Text>
          <Text>{toonDuur(som(rijen))}</Text>
        </View>
      </Page>
    </Document>
  );
}

function Rij({ r }: { r: UrenRij }) {
  const klant = r.project?.klant?.naam;
  return (
    <View style={s.rij} wrap={false}>
      <Text style={s.datum}>{dagnaam(r.datum).slice(0, 2)} {toonDatum(r.datum)}</Text>
      <Text style={s.tijd}>{r.begintijd && r.eindtijd ? `${kortTijd(r.begintijd)} – ${kortTijd(r.eindtijd)}` : ""}</Text>
      <Text style={s.pauze}>{r.pauze_minuten ? `${r.pauze_minuten} min` : ""}</Text>
      <Text style={s.soort}>{JOB_KORT[r.job]}</Text>
      <View style={s.project}>
        <Text>{r.project ? `${r.project.projectnummer} ${r.project.naam}` : ""}</Text>
        {klant && klant !== r.project?.naam && <Text style={{ color: GRIJS }}>{klant}</Text>}
        {r.notitie && <Text style={{ color: GRIJS }}>{r.notitie}</Text>}
      </View>
      <Text style={s.uren}>{toonDuur(r.minuten ?? 0)}</Text>
    </View>
  );
}
