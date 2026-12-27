import { BEDRIJFSNAAM } from "@/lib/huisstijl";
import { strToU8, zipSync } from "fflate";
import { vandaagIso } from "@/lib/datum";
import { maakSupabaseServerClient } from "@/lib/supabase/server";

// Back-up: alle gegevens als zip met backup.json (volledig) en per tabel een CSV voor Excel.
// Alleen voor de eigenaar. Foto's zelf zitten er niet in (alleen hun lijst), die blijven in Supabase.

const TABELLEN: { tabel: string; bestand: string }[] = [
  { tabel: "bedrijf", bestand: "bedrijfsgegevens" },
  { tabel: "klanten", bestand: "klanten" },
  { tabel: "projecten", bestand: "projecten" },
  { tabel: "projectfotos", bestand: "projectfotos-lijst" },
  { tabel: "prijsgroepen", bestand: "prijsgroepen" },
  { tabel: "prijsitems", bestand: "prijslijst" },
  { tabel: "offertes", bestand: "offertes" },
  { tabel: "offerte_tuindelen", bestand: "offerte-tuindelen" },
  { tabel: "offerte_onderdelen", bestand: "offerte-onderdelen" },
  { tabel: "offerteregels", bestand: "offerteregels" },
  { tabel: "registraties", bestand: "werkbon-registraties" },
  { tabel: "afspraken", bestand: "agenda" },
  { tabel: "facturen", bestand: "facturen" },
  { tabel: "factuurregels", bestand: "factuurregels" },
];

const PORTIE = 1000; // Supabase geeft maximaal 1000 rijen per keer

type Rij = Record<string, unknown>;

// Excel (Nederlands) verwacht ; als scheidingsteken en een komma in getallen.
function naarCsv(rijen: Rij[]): string {
  if (rijen.length === 0) return "";
  const kolommen = [...new Set(rijen.flatMap((r) => Object.keys(r)))];
  const cel = (waarde: unknown): string => {
    let tekst: string;
    if (waarde === null || waarde === undefined) tekst = "";
    else if (typeof waarde === "number") tekst = String(waarde).replace(".", ",");
    else if (typeof waarde === "boolean") tekst = waarde ? "ja" : "nee";
    else if (typeof waarde === "object") tekst = JSON.stringify(waarde);
    else tekst = String(waarde);
    return /[";\n\r]/.test(tekst) ? `"${tekst.replace(/"/g, '""')}"` : tekst;
  };
  const regels = [kolommen.join(";"), ...rijen.map((r) => kolommen.map((k) => cel(r[k])).join(";"))];
  return "\uFEFF" + regels.join("\r\n"); // BOM: Excel herkent dan de é, ë, € enz.
}

export async function GET() {
  const supabase = await maakSupabaseServerClient();
  const { data: sessie } = await supabase.auth.getClaims();
  if (!sessie?.claims) return new Response("Niet ingelogd", { status: 401 });
  const { data: isEigenaar } = await supabase.rpc("is_eigenaar");
  if (!isEigenaar) return new Response("Alleen de eigenaar kan een back-up maken", { status: 403 });

  const gegevens: Record<string, Rij[]> = {};
  for (const { tabel } of TABELLEN) {
    const rijen: Rij[] = [];
    for (let van = 0; ; van += PORTIE) {
      const { data, error } = await supabase.from(tabel).select("*").order("id").range(van, van + PORTIE - 1);
      if (error) {
        return new Response(`De back-up is niet gelukt (${tabel}). Probeer het opnieuw.`, { status: 500 });
      }
      rijen.push(...((data ?? []) as Rij[]));
      if (!data || data.length < PORTIE) break;
    }
    gegevens[tabel] = rijen;
  }

  const datum = vandaagIso();
  const backup = {
    app: BEDRIJFSNAAM,
    soort: "volledige back-up",
    gemaakt_op: new Date().toISOString(),
    aantallen: Object.fromEntries(Object.entries(gegevens).map(([t, r]) => [t, r.length])),
    gegevens,
  };

  const leesMij = [
    `Back-up ${BEDRIJFSNAAM}, gemaakt op ${datum}.`,
    "",
    "backup.json  = alle gegevens, volledig. Bewaar dit bestand: hiermee kan alles worden teruggezet.",
    "csv/...      = dezelfde gegevens per onderdeel, om te openen in Excel.",
    "",
    "Foto's zitten er niet in; die staan veilig in Supabase (zie csv/projectfotos-lijst.csv).",
    "Bewaar back-ups op een veilige plek (bijv. je eigen computer en een externe schijf): er staan klantgegevens in (AVG).",
  ].join("\r\n");

  const bestanden: Record<string, Uint8Array> = {
    "LEES-MIJ.txt": strToU8(leesMij),
    "backup.json": strToU8(JSON.stringify(backup)),
  };
  for (const { tabel, bestand } of TABELLEN) {
    bestanden[`csv/${bestand}.csv`] = strToU8(naarCsv(gegevens[tabel]));
  }

  // Onthouden wanneer de laatste back-up is gemaakt (voor de herinnering op de startpagina).
  await supabase.from("bedrijf").update({ laatste_backup_op: new Date().toISOString() }).eq("id", 1);

  // Niet comprimeren (level 0): Cloudflare Free geeft per verzoek weinig rekentijd.
  const zip = zipSync(bestanden, { level: 0 });
  return new Response(zip as BodyInit, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="backup-${datum}.zip"`,
      "Cache-Control": "no-store",
    },
  });
}
