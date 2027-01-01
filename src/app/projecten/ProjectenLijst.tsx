"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { SOORT_LABEL, type ProjectMetKlant, type ProjectStatus } from "@/lib/projecten";
import FavorietKnop from "./FavorietKnop";

type Filter = ProjectStatus | "alle" | "vandaag" | "werkbon";

const FILTERS: { waarde: Filter; label: string }[] = [
  { waarde: "vandaag", label: "Vandaag" },
  { waarde: "lopend", label: "Lopend" },
  { waarde: "afgerond", label: "Afgerond" },
  { waarde: "alle", label: "Alle" },
  { waarde: "werkbon", label: "Open werkbonnen" },
];

// Zoekbare lijst van projecten; favorieten staan bovenaan.
export default function ProjectenLijst({
  projecten,
  vandaagIds,
  werkbonIds,
}: {
  projecten: ProjectMetKlant[];
  vandaagIds: string[]; // projecten die vandaag in de agenda staan
  werkbonIds: string[]; // projecten met nog niet gefactureerde registraties
}) {
  const [zoek, setZoek] = useState("");
  const [filter, setFilter] = useState<Filter>(vandaagIds.length ? "vandaag" : "lopend");

  const gevonden = useMemo(() => {
    const term = zoek.trim().toLowerCase();
    return projecten
      .filter((p) =>
        filter === "alle"
          ? true
          : filter === "vandaag"
            ? vandaagIds.includes(p.id)
            : filter === "werkbon"
              ? werkbonIds.includes(p.id)
              : p.status === filter,
      )
      .filter(
        (p) =>
          !term ||
          [p.naam, p.projectnummer, p.klant?.naam, p.plaats, p.adres, String(p.klant?.klantnummer ?? "")]
            .filter(Boolean)
            .some((tekst) => tekst!.toLowerCase().includes(term)),
      )
      .sort((a, b) => Number(b.favoriet) - Number(a.favoriet));
  }, [projecten, zoek, filter, vandaagIds, werkbonIds]);

  return (
    <>
      <div className="sticky top-0 z-10 bg-white px-5 py-3 shadow-sm">
        <input
          type="search"
          value={zoek}
          onChange={(e) => setZoek(e.target.value)}
          placeholder="Zoek op naam, nummer of klant"
          aria-label="Zoek project"
          className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-base outline-none focus:border-merk-licht focus:ring-2 focus:ring-merk-licht/30"
        />
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Filter op status">
          {FILTERS.map((f) => (
            <button
              key={f.waarde}
              type="button"
              onClick={() => setFilter(f.waarde)}
              aria-pressed={filter === f.waarde}
              className={`rounded-full px-4 py-1.5 text-sm font-medium ${
                filter === f.waarde
                  ? "bg-merk-donker text-white"
                  : "bg-merk-zacht text-merk-donker hover:bg-merk-licht hover:text-white"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {gevonden.length === 0 ? (
        <p className="px-5 py-10 text-center text-gray-500">
          {projecten.length === 0
            ? "Nog geen projecten. Maak je eerste project aan."
            : filter === "vandaag"
              ? "Vandaag staat er geen project in de agenda."
              : filter === "werkbon" && !zoek.trim()
                ? "Er zijn geen projecten met een open werkbon."
                : "Geen project gevonden."}
        </p>
      ) : (
        <ul className="divide-y divide-gray-100">
          {gevonden.map((p) => (
            <li key={p.id} className="flex items-center pr-2">
              <Link href={filter === "werkbon" ? `/projecten/${p.id}/werkbon` : `/projecten/${p.id}`} className="min-w-0 flex-1 px-5 py-3 hover:bg-merk-zacht">
                <p className="flex items-center gap-2">
                  <span className="truncate font-semibold text-gray-900">{p.naam}</span>
                  {p.status === "afgerond" && (
                    <span className="shrink-0 rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-600">
                      Afgerond
                    </span>
                  )}
                </p>
                <p className="truncate text-sm text-gray-700">
                  {p.klant?.naam ?? "Onbekende klant"}
                  {p.klant && <span className="text-gray-400"> · klant {p.klant.klantnummer}</span>}
                </p>
                <p className="truncate text-xs text-gray-500">
                  {p.projectnummer} · {SOORT_LABEL[p.soort]}
                  {(p.adres || p.plaats) && ` · ${[p.adres, p.plaats].filter(Boolean).join(", ")}`}
                </p>
              </Link>
              <FavorietKnop id={p.id} favoriet={p.favoriet} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
