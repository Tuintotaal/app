import { BEDRIJFSNAAM } from "@/lib/huisstijl";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import MenuBalk from "@/components/MenuBalk";
import PaginaKop from "@/components/PaginaKop";
import VerwijderKnop from "@/components/VerwijderKnop";
import {
  naarInvoer,
  OFFERTE_INHOUD,
  type OfferteStatus,
  type TuindeelRij,
} from "@/lib/offertes";
import { maakSupabaseServerClient } from "@/lib/supabase/server";
import { haalArtikelen, haalGroepen } from "../../prijzen/haalPrijslijst";
import { offerteVerwijderen } from "../acties";
import OfferteBewerker from "./OfferteBewerker";
import type { PdfBedrijf, PdfKlant, PdfProject } from "./pdf/OffertePdf";

const LEEG_BEDRIJF: PdfBedrijf = {
  naam: BEDRIJFSNAAM,
  adres: null,
  postcode: null,
  plaats: null,
  telefoon: null,
  email: null,
  website: null,
  kvk: null,
  btw_nummer: null,
  iban: null,
};

export const metadata: Metadata = { title: "Offerte" };

type OfferteMetProject = {
  id: string;
  offertenummer: string;
  datum: string;
  geldig_tot: string | null;
  status: OfferteStatus;
  inleiding: string | null;
  afsluiting: string | null;
  project:
    | (PdfProject & { id: string; klant: (PdfKlant & { id: string; email: string | null }) | null })
    | null;
  tuindelen: TuindeelRij[];
};

export default async function OffertePagina({ params }: PageProps<"/offertes/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await maakSupabaseServerClient();
  const [{ data }, groepen, { artikelen }, { data: bedrijf }] = await Promise.all([
    supabase
      .from("offertes")
      .select(
        `id, offertenummer, datum, geldig_tot, status, inleiding, afsluiting,
         project:projecten(id, naam, projectnummer, adres, postcode, plaats,
           klant:klanten(id, naam, adres, postcode, plaats, email)),
         ${OFFERTE_INHOUD}`,
      )
      .eq("id", id)
      .maybeSingle(),
    haalGroepen(),
    haalArtikelen(),
    supabase
      .from("bedrijf")
      .select("naam, adres, postcode, plaats, telefoon, email, website, kvk, btw_nummer, iban")
      .eq("id", 1)
      .maybeSingle(),
  ]);
  const offerte = data as unknown as OfferteMetProject | null;
  if (!offerte) notFound();

  const codes = new Map(artikelen.map((a) => [a.id, a.code]));
  const project = offerte.project;

  return (
    <div className="flex flex-1 flex-col pb-24">
      <PaginaKop
        titel={`Offerte ${offerte.offertenummer}`}
        terug={project ? { href: `/projecten/${project.id}`, label: project.naam } : { href: "/projecten", label: "Projecten" }}
      />

      <main className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-4 py-5">
        {project && (
          <p className="text-sm text-gray-600">
            Project{" "}
            <Link href={`/projecten/${project.id}`} className="text-merk-donker underline">
              {project.projectnummer} {project.naam}
            </Link>
            {project.klant && (
              <>
                {" "}· klant{" "}
                <Link href={`/klanten/${project.klant.id}`} className="text-merk-donker underline">
                  {project.klant.naam}
                </Link>
              </>
            )}
          </p>
        )}

        <OfferteBewerker
          offerteId={offerte.id}
          status={offerte.status}
          beginKop={{
            datum: offerte.datum,
            geldig_tot: offerte.geldig_tot ?? "",
            inleiding: offerte.inleiding ?? "",
            afsluiting: offerte.afsluiting ?? "",
          }}
          beginTuindelen={naarInvoer(offerte.tuindelen ?? [], codes)}
          groepen={groepen}
          artikelen={artikelen}
          pdf={{
            basis: {
              offertenummer: offerte.offertenummer,
              bedrijf: (bedrijf as PdfBedrijf | null) ?? { ...LEEG_BEDRIJF },
              klant: project?.klant ?? null,
              project,
            },
            email: project?.klant?.email ?? null,
            bestandsnaam: `Offerte ${offerte.offertenummer}${project?.klant ? ` - ${project.klant.naam}` : ""}.pdf`.replace(/[\\/:*?"<>|]/g, ""),
          }}
        />

        <VerwijderKnop
          actie={offerteVerwijderen.bind(null, offerte.id)}
          vraag={`Weet je zeker dat je offerte ${offerte.offertenummer} wilt verwijderen? Dit kan niet ongedaan worden gemaakt.`}
          label="Offerte verwijderen"
        />
      </main>

      <MenuBalk />
    </div>
  );
}
