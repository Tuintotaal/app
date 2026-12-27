import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import MenuBalk from "@/components/MenuBalk";
import PaginaKop from "@/components/PaginaKop";
import {
  KLANT_VELDEN,
  belLink,
  routeLink,
  toonTelefoon,
  volledigAdres,
  type Klant,
} from "@/lib/klanten";
import { PROJECT_VELDEN, SOORT_LABEL, type Project } from "@/lib/projecten";
import { maakSupabaseServerClient } from "@/lib/supabase/server";
import FacturenLijst from "../../facturen/FacturenLijst";
import { haalFacturen } from "../../facturen/haalFacturen";
import OffertesLijst, { type OfferteKort } from "../../offertes/OffertesLijst";
import { BelIcoon, RouteIcoon } from "@/components/iconen";

export const metadata: Metadata = { title: "Klant" };

export default async function KlantPagina({ params }: PageProps<"/klanten/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await maakSupabaseServerClient();
  const [{ data }, { data: projectRegels }, { data: offerteRegels }] = await Promise.all([
    supabase.from("klanten").select(KLANT_VELDEN).eq("id", id).maybeSingle(),
    supabase
      .from("projecten")
      .select(PROJECT_VELDEN)
      .eq("klant_id", id)
      .order("projectnummer", { ascending: false }),
    supabase
      .from("offertes")
      .select("id, offertenummer, datum, status, project:projecten!inner(naam, klant_id)")
      .eq("project.klant_id", id)
      .order("offertenummer", { ascending: false }),
  ]);
  const offertes: OfferteKort[] = (
    (offerteRegels ?? []) as unknown as (Omit<OfferteKort, "projectNaam"> & { project: { naam: string } })[]
  ).map(({ project, ...o }) => ({ ...o, projectNaam: project.naam }));
  const klant = data as Klant | null;
  if (!klant) notFound();
  // Lopende projecten eerst, daarna afgeronde.
  const projecten = ((projectRegels ?? []) as Project[]).sort(
    (a, b) => Number(a.status === "afgerond") - Number(b.status === "afgerond"),
  );

  const adres = volledigAdres(klant);
  const route = routeLink(klant);

  return (
    <div className="flex flex-1 flex-col pb-24">
      <PaginaKop
        titel={klant.naam}
        terug={{ href: "/klanten", label: "Klanten" }}
        rechts={
          <Link
            href={`/klanten/${klant.id}/bewerken`}
            className="shrink-0 rounded-lg bg-white/15 px-3 py-2 text-sm font-semibold text-white hover:bg-white hover:text-merk-donker"
          >
            Wijzigen
          </Link>
        }
      />

      <main className="mx-auto flex w-full max-w-xl flex-col gap-5 px-5 py-5">
        {/* Snelle acties */}
        <div className="grid grid-cols-2 gap-3">
          {klant.telefoon ? (
            <a href={belLink(klant.telefoon)} className={actieKnop}>
              <BelIcoon /> Bellen
            </a>
          ) : (
            <span className={`${actieKnop} opacity-40`}>
              <BelIcoon /> Geen telefoon
            </span>
          )}
          {route ? (
            <a href={route} target="_blank" rel="noopener noreferrer" className={actieKnop}>
              <RouteIcoon /> Route
            </a>
          ) : (
            <span className={`${actieKnop} opacity-40`}>
              <RouteIcoon /> Geen adres
            </span>
          )}
        </div>

        <Blok titel="Gegevens">
          <dl className="grid grid-cols-[7rem_1fr] gap-x-3 gap-y-2 text-sm">
            <dt className="text-gray-500">Klantnummer</dt>
            <dd>{klant.klantnummer}</dd>
            <dt className="text-gray-500">Adres</dt>
            <dd>{adres ?? "—"}</dd>
            <dt className="text-gray-500">Telefoon</dt>
            <dd>
              {klant.telefoon ? (
                <a href={belLink(klant.telefoon)} className="text-merk-donker underline">
                  {toonTelefoon(klant.telefoon)}
                </a>
              ) : (
                "—"
              )}
            </dd>
            <dt className="text-gray-500">E-mail</dt>
            <dd className="break-all">
              {klant.email ? (
                <a href={`mailto:${klant.email}`} className="text-merk-donker underline">
                  {klant.email}
                </a>
              ) : (
                "—"
              )}
            </dd>
          </dl>
          {klant.notities && (
            <div className="mt-4 rounded-lg bg-merk-zacht p-3 text-sm whitespace-pre-line">
              {klant.notities}
            </div>
          )}
        </Blok>

        <Blok titel="Projecten">
          {projecten.length === 0 ? (
            <p className="text-sm text-gray-500">Nog geen projecten.</p>
          ) : (
            <ul className="-mx-4 divide-y divide-gray-100">
              {projecten.map((p) => (
                <li key={p.id}>
                  <Link href={`/projecten/${p.id}`} className="block px-4 py-2.5 hover:bg-merk-zacht">
                    <p className="flex items-center gap-2">
                      <span className="truncate font-medium">{p.naam}</span>
                      {p.status === "afgerond" && (
                        <span className="shrink-0 rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-600">
                          Afgerond
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-gray-500">
                      {p.projectnummer} · {SOORT_LABEL[p.soort]}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Link
            href={`/projecten/nieuw?klant=${klant.id}`}
            className="mt-3 flex items-center justify-center rounded-xl bg-merk-zacht py-2.5 font-semibold text-merk-donker hover:bg-merk-licht hover:text-white"
          >
            + Nieuw project
          </Link>
        </Blok>
        <Blok titel="Offertes">
          <OffertesLijst offertes={offertes} />
        </Blok>
        <Blok titel="Facturen">
          <FacturenLijst facturen={await haalFacturen({ klantId: klant.id })} />
          <Link
            href={`/facturen/nieuw?klant=${klant.id}`}
            className="mt-3 flex items-center justify-center rounded-xl bg-merk-zacht py-2.5 font-semibold text-merk-donker hover:bg-merk-licht hover:text-white"
          >
            + Losse factuur
          </Link>
        </Blok>
      </main>

      <MenuBalk />
    </div>
  );
}

const actieKnop =
  "flex items-center justify-center gap-2 rounded-xl bg-merk-donker py-3 font-semibold text-white hover:bg-merk-licht";

function Blok({ titel, children }: { titel: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-4">
      <h2 className="mb-3 text-lg font-semibold text-merk-donker">{titel}</h2>
      {children}
    </section>
  );
}
