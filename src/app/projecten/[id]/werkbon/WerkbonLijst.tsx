"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { toonDatum } from "@/lib/datum";
import { decimaalNaarDuizendsten, toonAantal } from "@/lib/geld";
import {
  JOB_KLEUR,
  JOB_KORT,
  kortTijd,
  toonDuur,
  type Registratie,
  type RegistratieSoort,
} from "@/lib/registraties";

type Filter = RegistratieSoort | "alle";

const FILTERS: { waarde: Filter; label: string }[] = [
  { waarde: "alle", label: "Alle" },
  { waarde: "werkuren", label: "Werkuren" },
  { waarde: "artikel", label: "Artikelen" },
  { waarde: "materieel", label: "Materieel" },
];

const DAGNAAM = new Intl.DateTimeFormat("nl-NL", { weekday: "long", timeZone: "UTC" });

// Registraties per dag, nieuwste dag bovenaan; filter op soort.
export default function WerkbonLijst({ projectId, registraties }: { projectId: string; registraties: Registratie[] }) {
  const [filter, setFilter] = useState<Filter>("alle");

  const perDag = useMemo(() => {
    const dagen = new Map<string, Registratie[]>();
    for (const r of registraties) {
      if (filter !== "alle" && r.soort !== filter) continue;
      dagen.set(r.datum, [...(dagen.get(r.datum) ?? []), r]);
    }
    return [...dagen.entries()].sort(([a], [b]) => b.localeCompare(a));
  }, [registraties, filter]);

  return (
    <>
      <div className="sticky top-0 z-10 flex gap-2 overflow-x-auto bg-white px-5 py-3 shadow-sm" role="group" aria-label="Filter op soort">
        {FILTERS.map((f) => (
          <button
            key={f.waarde}
            type="button"
            onClick={() => setFilter(f.waarde)}
            aria-pressed={filter === f.waarde}
            className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-medium ${
              filter === f.waarde ? "bg-merk-donker text-white" : "bg-merk-zacht text-merk-donker hover:bg-merk-licht hover:text-white"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {perDag.length === 0 ? (
        <p className="px-5 py-10 text-center text-gray-500">
          {registraties.length === 0 ? "Nog niets op de werkbon." : "Geen registraties van deze soort."}
        </p>
      ) : (
        perDag.map(([datum, lijst]) => {
          const minuten = lijst.reduce((som, r) => som + (r.minuten ?? 0), 0);
          return (
            <section key={datum}>
              <h2 className="flex justify-between bg-merk-zacht px-5 py-2 text-sm font-semibold text-merk-donker">
                <span className="first-letter:uppercase">
                  {DAGNAAM.format(new Date(`${datum}T12:00:00Z`))} {toonDatum(datum)}
                </span>
                {minuten > 0 && <span>{toonDuur(minuten)}</span>}
              </h2>
              <ul className="divide-y divide-gray-100">
                {lijst.map((r) => (
                  <li key={r.id}>
                    <Link href={`/projecten/${projectId}/werkbon/${r.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-merk-zacht">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">
                          {r.soort === "werkuren"
                            ? r.begintijd
                              ? `${kortTijd(r.begintijd)} – ${kortTijd(r.eindtijd)}${r.pauze_minuten ? ` (${r.pauze_minuten} min pauze)` : ""}`
                              : "Totaal uren"
                            : `${toonAantal(decimaalNaarDuizendsten(r.aantal ?? 0))} ${r.eenheid} ${r.omschrijving}`}
                          {r.medewerker_naam && <span className="font-normal text-gray-600"> · {r.medewerker_naam}</span>}
                        </span>
                        {r.notitie && <span className="block truncate text-xs text-gray-500">{r.notitie}</span>}
                      </span>
                      {r.soort === "werkuren" && <span className="shrink-0 text-sm font-semibold">{toonDuur(r.minuten ?? 0)}</span>}
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${JOB_KLEUR[r.job]}`}>{JOB_KORT[r.job]}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          );
        })
      )}
    </>
  );
}
