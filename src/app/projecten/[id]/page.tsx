import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RouteIcoon } from "@/components/iconen";
import MenuBalk from "@/components/MenuBalk";
import PaginaKop from "@/components/PaginaKop";
import { toonDatum } from "@/lib/datum";
import { routeLink, volledigAdres } from "@/lib/klanten";
import {
  PROJECT_MET_KLANT,
  SOORT_LABEL,
  STATUS_LABEL,
  type ProjectMetKlant,
} from "@/lib/projecten";
import { maakSupabaseServerClient } from "@/lib/supabase/server";
import FacturenLijst from "../../facturen/FacturenLijst";
import { haalFacturen } from "../../facturen/haalFacturen";
import NieuweOfferteKnop from "../../offertes/NieuweOfferteKnop";
import { haalTodos } from "../../todos/gegevens";
import TodoLijst from "../../todos/TodoLijst";
import TodoToevoegen from "../../todos/TodoToevoegen";
import OffertesLijst, { type OfferteKort } from "../../offertes/OffertesLijst";
import { toonDuur } from "@/lib/registraties";
import FavorietKnop from "../FavorietKnop";
import ToevoegKnoppen from "./werkbon/ToevoegKnoppen";
import Fotos, { type Foto } from "./Fotos";

export const metadata: Metadata = { title: "Project" };

export default async function ProjectPagina({ params }: PageProps<"/projecten/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await maakSupabaseServerClient();
  const [{ data }, { data: fotoRegels }, { data: isEigenaar }, { data: offertes }, { data: registraties }] = await Promise.all([
    supabase.from("projecten").select(PROJECT_MET_KLANT).eq("id", id).maybeSingle(),
    supabase
      .from("projectfotos")
      .select("id, pad")
      .eq("project_id", id)
      .order("aangemaakt_op", { ascending: false }),
    supabase.rpc("is_eigenaar"),
    supabase
      .from("offertes")
      .select("id, offertenummer, datum, status")
      .eq("project_id", id)
      .order("offertenummer", { ascending: false }),
    supabase.from("registraties").select("soort, minuten").eq("project_id", id).eq("status", "open"),
  ]);

  // Tellers voor de werkbon (alleen wat nog niet gefactureerd is).
  const tellers = { minuten: 0, artikel: 0, materieel: 0 };
  for (const r of (registraties ?? []) as { soort: string; minuten: number | null }[]) {
    if (r.soort === "werkuren") tellers.minuten += r.minuten ?? 0;
    else if (r.soort === "artikel") tellers.artikel++;
    else if (r.soort === "materieel") tellers.materieel++;
  }
  const project = data as unknown as ProjectMetKlant | null;
  if (!project) notFound();
  const [facturen, todos] = await Promise.all([
    isEigenaar ? haalFacturen({ projectId: project.id }) : Promise.resolve([]),
    haalTodos(project.id),
  ]);

  // Tijdelijke links (1 uur geldig) naar de privé foto's.
  let fotos: Foto[] = [];
  if (fotoRegels?.length) {
    const { data: links } = await supabase.storage
      .from("projectfotos")
      .createSignedUrls(fotoRegels.map((f) => f.pad), 60 * 60);
    fotos = fotoRegels.map((f, i) => ({ id: f.id, url: links?.[i]?.signedUrl ?? null }));
  }

  const adres = volledigAdres(project);
  const route = routeLink(project);

  return (
    <div className="flex flex-1 flex-col pb-24">
      <PaginaKop
        titel={project.naam}
        terug={{ href: "/projecten", label: "Projecten" }}
        rechts={
          <div className="flex items-center">
            <FavorietKnop id={project.id} favoriet={project.favoriet} licht />
            <Link
              href={`/projecten/${project.id}/bewerken`}
              className="shrink-0 rounded-lg bg-white/15 px-3 py-2 text-sm font-semibold text-white hover:bg-white hover:text-merk-donker"
            >
              Wijzigen
            </Link>
          </div>
        }
      />

      <main className="mx-auto flex w-full max-w-xl flex-col gap-5 px-5 py-5">
        <Blok titel="Detail">
          <dl className="grid grid-cols-[7rem_1fr] gap-x-3 gap-y-2 text-sm">
            <dt className="text-gray-500">Projectnummer</dt>
            <dd>{project.projectnummer}</dd>
            <dt className="text-gray-500">Klant</dt>
            <dd>
              {project.klant ? (
                <Link href={`/klanten/${project.klant.id}`} className="text-merk-donker underline">
                  {project.klant.naam}
                </Link>
              ) : (
                "—"
              )}
              {project.klant && <span className="text-gray-400"> · {project.klant.klantnummer}</span>}
            </dd>
            <dt className="text-gray-500">Soort</dt>
            <dd>{SOORT_LABEL[project.soort]}</dd>
            <dt className="text-gray-500">Status</dt>
            <dd>{STATUS_LABEL[project.status]}</dd>
            <dt className="text-gray-500">Startdatum</dt>
            <dd>{toonDatum(project.startdatum)}</dd>
            <dt className="text-gray-500">Adres</dt>
            <dd>{adres ?? "—"}</dd>
          </dl>
          <div className="mt-4 grid grid-cols-2 gap-2">
            {route ? (
              <a
                href={route}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 rounded-xl bg-merk-zacht py-3 font-semibold text-merk-donker hover:bg-merk-licht hover:text-white"
              >
                <RouteIcoon /> Route
              </a>
            ) : (
              <span />
            )}
            <Link
              href={`/agenda/nieuw?project=${project.id}`}
              className="flex items-center justify-center gap-2 rounded-xl bg-merk-zacht py-3 font-semibold text-merk-donker hover:bg-merk-licht hover:text-white"
            >
              📅 Inplannen
            </Link>
          </div>
          {project.notities && (
            <div className="mt-4 rounded-lg bg-merk-zacht p-3 text-sm whitespace-pre-line">
              {project.notities}
            </div>
          )}
        </Blok>

        <Blok titel="Foto's">
          <Fotos projectId={project.id} fotos={fotos} magVerwijderen={Boolean(isEigenaar)} />
        </Blok>

        <Blok titel={`To do's${todos.open.length ? ` (${todos.open.length})` : ""}`}>
          <TodoLijst todos={todos.open} toonProject={false} leeg="Geen open taken voor dit project." />
          {Boolean(isEigenaar) && (
            <div className="mt-3 border-t border-gray-100 pt-3">
              <TodoToevoegen vastProject={project.id} />
            </div>
          )}
        </Blok>

        <Blok titel="Offerte">
          <OffertesLijst offertes={(offertes ?? []) as OfferteKort[]} />
          {Boolean(isEigenaar) && <NieuweOfferteKnop projectId={project.id} />}
        </Blok>
        <Blok titel="Werkbon">
          <Link href={`/projecten/${project.id}/werkbon`} className="mb-3 grid grid-cols-3 gap-2 text-center">
            <Teller label="Werkuren" waarde={toonDuur(tellers.minuten)} />
            <Teller label="Artikelen" waarde={String(tellers.artikel)} />
            <Teller label="Materieel" waarde={String(tellers.materieel)} />
          </Link>
          <ToevoegKnoppen projectId={project.id} />
          <Link
            href={`/projecten/${project.id}/werkbon`}
            className="mt-3 block text-center text-sm font-medium text-merk-donker underline-offset-4 hover:underline"
          >
            Alle registraties bekijken →
          </Link>
        </Blok>
        <Blok titel="Facturen">
          <FacturenLijst facturen={facturen} />
          {Boolean(isEigenaar) && (
            <Link
              href={`/projecten/${project.id}/factuur`}
              className="mt-3 flex items-center justify-center rounded-xl bg-merk-donker py-2.5 font-semibold text-white hover:bg-merk-licht"
            >
              Factuur maken van werkbon
            </Link>
          )}
          {Boolean(isEigenaar) && (
            <Link
              href={`/facturen/nieuw?project=${project.id}`}
              className="mt-2 flex items-center justify-center rounded-xl bg-merk-zacht py-2.5 font-semibold text-merk-donker hover:bg-merk-licht hover:text-white"
            >
              + Losse factuur (bijv. startnota)
            </Link>
          )}
          {Boolean(isEigenaar) && (
            <Link
              href={`/projecten/${project.id}/nacalculatie`}
              className="mt-2 flex items-center justify-center rounded-xl bg-merk-zacht py-2.5 font-semibold text-merk-donker hover:bg-merk-licht hover:text-white"
            >
              Nacalculatie (uren en materialen)
            </Link>
          )}
        </Blok>
      </main>

      <MenuBalk />
    </div>
  );
}

function Teller({ label, waarde }: { label: string; waarde: string }) {
  return (
    <span className="rounded-xl bg-merk-zacht py-2">
      <span className="block text-lg font-semibold text-merk-donker">{waarde}</span>
      <span className="block text-xs text-gray-600">{label}</span>
    </span>
  );
}

function Blok({ titel, children }: { titel: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-4">
      <h2 className="mb-3 text-lg font-semibold text-merk-donker">{titel}</h2>
      {children}
    </section>
  );
}
