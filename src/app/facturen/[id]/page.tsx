import { BEDRIJFSNAAM } from "@/lib/huisstijl";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import MenuBalk from "@/components/MenuBalk";
import PaginaKop from "@/components/PaginaKop";
import VerwijderKnop from "@/components/VerwijderKnop";
import { toonDatum, vandaagIso } from "@/lib/datum";
import { factuurTotalen, statusWeergave, uitDatabase, type Betaalconditie, type FactuurregelRij, type FactuurStatus } from "@/lib/facturen";
import { maakMail } from "@/lib/factuurmail";
import { achternaam } from "@/lib/klanten";
import { maakSupabaseServerClient } from "@/lib/supabase/server";
import { creditfactuurVerwijderen, factuurVervallen, factuurVerwijderen } from "../acties";
import FactuurTabel from "../FactuurTabel";
import BetaaldKnop from "./BetaaldKnop";
import type { FactuurPdfGegevens } from "./FactuurPdf";
import FactuurPdfKnoppen from "./FactuurPdfKnoppen";

export const metadata: Metadata = { title: "Factuur" };

type Factuur = {
  id: string;
  factuurnummer: string;
  datum: string;
  vervaldatum: string;
  betaalconditie: Betaalconditie;
  betreft: string | null;
  status: FactuurStatus;
  betaald_op: string | null;
  vervallen_op: string | null;
  credit_van: string | null;
  origineel: { id: string; factuurnummer: string; status: FactuurStatus } | null;
  klant: { id: string; naam: string; adres: string | null; postcode: string | null; plaats: string | null; notities: string | null; email: string | null } | null;
  project: { id: string; naam: string; projectnummer: string } | null;
  regels: FactuurregelRij[];
};

const LEEG_BEDRIJF: FactuurPdfGegevens["bedrijf"] = {
  naam: BEDRIJFSNAAM, adres: null, postcode: null, plaats: null, telefoon: null, email: null, website: null, kvk: null, btw_nummer: null, iban: null,
};

export default async function FactuurPagina({ params }: PageProps<"/facturen/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await maakSupabaseServerClient();
  const [{ data }, { data: bedrijfData }, { data: creditData }] = await Promise.all([
    supabase
      .from("facturen")
      .select(
        `id, factuurnummer, datum, vervaldatum, betaalconditie, betreft, status, betaald_op, vervallen_op, credit_van,
         origineel:credit_van(id, factuurnummer, status),
         klant:klanten(id, naam, adres, postcode, plaats, notities, email), project:projecten(id, naam, projectnummer),
         regels:factuurregels(id, volgorde, blok, omschrijving, aantal, eenheid, prijs, btw, offerte_id)`,
      )
      .eq("id", id)
      .maybeSingle(),
    supabase.from("bedrijf").select("naam, adres, postcode, plaats, telefoon, email, website, kvk, btw_nummer, iban, factuur_mailtekst").eq("id", 1).maybeSingle(),
    supabase.from("facturen").select("id, factuurnummer").eq("credit_van", id).maybeSingle(),
  ]);
  const factuur = data as unknown as Factuur | null;
  if (!factuur) notFound();
  const bedrijf = (bedrijfData as FactuurPdfGegevens["bedrijf"] | null) ?? LEEG_BEDRIJF;
  const credit = creditData as { id: string; factuurnummer: string } | null; // creditfactuur bij deze factuur

  const isCredit = factuur.credit_van !== null;
  const regels = uitDatabase(factuur.regels);
  const totalen = factuurTotalen(regels);
  const weergave = statusWeergave(factuur.status, isCredit, factuur.vervaldatum, vandaagIso());

  // Verwijderen: alleen de laatste factuur van het jaar (geen gat in de nummering), open, geen creditfactuur-koppeling.
  const { data: laatste } = await supabase
    .from("facturen")
    .select("factuurnummer")
    .like("factuurnummer", `${factuur.factuurnummer.slice(0, 6)}%`)
    .order("factuurnummer", { ascending: false })
    .limit(1)
    .maybeSingle();
  const zonderCredit = !isCredit && !credit;
  const magVerwijderen = zonderCredit && factuur.status === "open" && laatste?.factuurnummer === factuur.factuurnummer;
  const magVervallen = zonderCredit && factuur.status === "open" && !magVerwijderen;
  const magCrediteren = zonderCredit && (factuur.status === "open" || factuur.status === "betaald");
  // Creditfactuur verwijderen: de laatste, en nog niet terugbetaald (alleen "verrekend" bij een volledig gecrediteerde factuur).
  const isLaatste = laatste?.factuurnummer === factuur.factuurnummer;
  const magCreditVerwijderen =
    isCredit && isLaatste && (factuur.status === "open" || factuur.origineel?.status === "gecrediteerd");
  const toonPdf = factuur.status !== "vervallen";
  const toonBetaald = factuur.status === "open" || factuur.status === "betaald";

  const titel = isCredit ? "Creditfactuur" : "Factuur";
  const mail = maakMail(
    {
      isCredit,
      factuurnummer: factuur.factuurnummer,
      datum: factuur.datum,
      vervaldatum: factuur.vervaldatum,
      betaalconditie: factuur.betaalconditie,
      totaalIncl: totalen.incl,
      klantNaam: factuur.klant?.naam ?? "klant",
      bedrijfNaam: bedrijf.naam,
      bedrijfAdres: [bedrijf.adres, [bedrijf.postcode, bedrijf.plaats].filter(Boolean).join(" ")].filter(Boolean).join(", "),
      bedrijfEmail: bedrijf.email,
      bedrijfTelefoon: bedrijf.telefoon,
      iban: bedrijf.iban,
    },
    (bedrijfData as { factuur_mailtekst: string | null } | null)?.factuur_mailtekst ?? null,
  );
  // Bijv. "Factuur FA2027001 - van Dijk - 05-01-2027"
  const pdfNaam = [`${titel} ${factuur.factuurnummer}`, factuur.klant && achternaam(factuur.klant), toonDatum(factuur.datum)]
    .filter(Boolean)
    .join(" - ")
    .replace(/[\\/:*?"<>|]/g, "");

  return (
    <div className="flex flex-1 flex-col pb-24">
      <PaginaKop
        titel={`${titel} ${factuur.factuurnummer}`}
        terug={factuur.project ? { href: `/projecten/${factuur.project.id}`, label: factuur.project.naam } : { href: "/facturen", label: "Facturen" }}
      />
      <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-5">
        <section className="flex flex-col gap-3 rounded-2xl border border-gray-200 bg-white p-4">
          <p className="flex flex-wrap items-center gap-2 text-sm">
            Status:
            <span className={`rounded-full px-2.5 py-0.5 font-semibold ${weergave.kleur}`}>
              {weergave.label}
              {factuur.status === "vervallen" && factuur.vervallen_op && ` op ${toonDatum(factuur.vervallen_op)}`}
              {factuur.status === "betaald" && factuur.betaald_op && ` op ${toonDatum(factuur.betaald_op)}`}
            </span>
          </p>

          {isCredit && factuur.origineel && (
            <p className="rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-800">
              Creditfactuur voor factuur{" "}
              <Link href={`/facturen/${factuur.origineel.id}`} className="font-semibold underline">{factuur.origineel.factuurnummer}</Link>.
            </p>
          )}
          {credit && (
            <p className="rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-800">
              Gecrediteerd met creditfactuur{" "}
              <Link href={`/facturen/${credit.id}`} className="font-semibold underline">{credit.factuurnummer}</Link>.
            </p>
          )}

          <dl className="grid grid-cols-[7rem_1fr] gap-x-3 gap-y-1 text-sm">
            <dt className="text-gray-500">Klant</dt>
            <dd>
              {factuur.klant ? (
                <Link href={`/klanten/${factuur.klant.id}`} className="text-merk-donker underline">{factuur.klant.naam}</Link>
              ) : "—"}
            </dd>
            {factuur.project && (
              <>
                <dt className="text-gray-500">Project</dt>
                <dd>{factuur.project.projectnummer} {factuur.project.naam}</dd>
              </>
            )}
            <dt className="text-gray-500">Betreft</dt>
            <dd>{factuur.betreft ?? "—"}</dd>
            <dt className="text-gray-500">Datum</dt>
            <dd>{toonDatum(factuur.datum)}</dd>
            {!isCredit && (
              <>
                <dt className="text-gray-500">{factuur.betaalconditie === "voor_aanvang" ? "Betalen" : "Vervaldatum"}</dt>
                <dd>{factuur.betaalconditie === "voor_aanvang" ? "Vóór aanvang van de werkzaamheden" : toonDatum(factuur.vervaldatum)}</dd>
              </>
            )}
          </dl>

          {factuur.status === "vervallen" && (
            <p className="rounded-lg bg-gray-50 px-3 py-2 text-sm text-gray-600">
              Deze factuur is vervallen. Hij telt nergens meer mee en blijft alleen bewaard zodat het nummer verklaarbaar is.
            </p>
          )}

          {toonPdf && (
            <FactuurPdfKnoppen
              bestandsnaam={`${pdfNaam}.pdf`}
              klantId={factuur.klant?.id ?? null}
              email={factuur.klant?.email ?? null}
              mail={mail}
              gegevens={{
                documentTitel: pdfNaam,
                factuurnummer: factuur.factuurnummer,
                datum: factuur.datum,
                vervaldatum: factuur.vervaldatum,
                betaalconditie: factuur.betaalconditie,
                betreft: factuur.betreft,
                regels,
                bedrijf,
                klant: factuur.klant && {
                  naam: factuur.klant.naam,
                  adres: factuur.klant.adres,
                  postcode: factuur.klant.postcode,
                  plaats: factuur.klant.plaats,
                },
                projectnummer: factuur.project?.projectnummer ?? null,
                creditVoor: factuur.origineel?.factuurnummer ?? null,
              }}
            />
          )}
          {toonBetaald && <BetaaldKnop id={factuur.id} betaald={factuur.status === "betaald"} isCredit={isCredit} />}
        </section>

        <section className="rounded-2xl border border-gray-200 bg-white p-4">
          <FactuurTabel regels={regels} totalen={totalen} />
        </section>

        {magCrediteren && (
          <section className="rounded-2xl border border-blue-200 bg-blue-50/50 p-4">
            <p className="text-sm text-gray-700">
              Klopt deze factuur niet en heeft de klant hem al ontvangen of betaald? Maak dan een creditfactuur.
            </p>
            <Link
              href={`/facturen/${factuur.id}/crediteren`}
              className="mt-3 inline-flex rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
            >
              Creditfactuur maken
            </Link>
          </section>
        )}

        {magCreditVerwijderen && (
          <VerwijderKnop
            actie={creditfactuurVerwijderen.bind(null, factuur.id)}
            vraag={`Creditfactuur ${factuur.factuurnummer} verwijderen?\n\nDoe dit alleen als je deze creditfactuur nog NIET naar de klant hebt gestuurd.\n\nHet nummer komt vrij en alles gaat terug zoals het was: factuur ${factuur.origineel?.factuurnummer ?? ""} staat weer open (of betaald), en eventueel teruggezette registraties horen weer bij die factuur.`}
            label="Creditfactuur verwijderen (nog niet verstuurd)"
          />
        )}
        {isCredit && !magCreditVerwijderen && (
          <p className="text-xs text-gray-500">
            {!isLaatste
              ? "Deze creditfactuur kan niet worden verwijderd, omdat er al een nieuwere factuur is (anders ontstaat er een gat in je nummering)."
              : "Deze creditfactuur is al als terugbetaald gemarkeerd en kan daarom niet worden verwijderd."}
          </p>
        )}

        {magVerwijderen && (
          <VerwijderKnop
            actie={factuurVerwijderen.bind(null, factuur.id)}
            vraag={`Factuur ${factuur.factuurnummer} verwijderen?\n\nDoe dit alleen als je deze factuur nog NIET naar de klant hebt gestuurd.\n\nHet nummer komt vrij voor de volgende factuur, en de registraties staan weer op de werkbon. Zo kun je de factuur aanpassen en opnieuw maken.`}
            label="Factuur verwijderen (nog niet verstuurd)"
          />
        )}
        {magVervallen && (
          <div className="flex flex-col gap-2">
            <p className="text-xs text-gray-500">
              Nog niet verstuurd? Laat de factuur dan vervallen: het nummer blijft gebruikt (als &quot;Vervallen&quot; in je overzicht) en de registraties gaan terug naar de werkbon.
            </p>
            <VerwijderKnop
              actie={factuurVervallen.bind(null, factuur.id)}
              vraag={`Factuur ${factuur.factuurnummer} laten vervallen?\n\nDoe dit alleen als je deze factuur nog NIET naar de klant hebt gestuurd.\n\nHet nummer blijft gebruikt en de factuur blijft als "Vervallen" in je overzicht staan. De registraties gaan terug naar de werkbon.`}
              label="Factuur laten vervallen (nog niet verstuurd)"
            />
          </div>
        )}
      </main>
      <MenuBalk />
    </div>
  );
}
