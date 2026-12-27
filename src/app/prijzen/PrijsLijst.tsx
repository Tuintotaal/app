"use client";

import Link from "next/link";
import { useMemo, useOptimistic, useState, useTransition } from "react";
import { decimaalNaarCenten, metBtw, toonBedrag } from "@/lib/geld";
import type { Prijsgroep, Prijsitem } from "@/lib/prijzen";
import { favorietZetten } from "./acties";

// Zoekbare prijslijst, per groep; filter op groep of favorieten.
export default function PrijsLijst({
  groepen,
  artikelen,
}: {
  groepen: Prijsgroep[];
  artikelen: Prijsitem[];
}) {
  const [zoek, setZoek] = useState("");
  const [filter, setFilter] = useState<string>("alle"); // "alle", "favorieten" of een groep-id

  const perGroep = useMemo(() => {
    const term = zoek.trim().toLowerCase();
    const gevonden = artikelen.filter(
      (a) =>
        (filter === "alle" || (filter === "favorieten" ? a.favoriet : a.groep_id === filter)) &&
        (!term || a.code.toLowerCase().includes(term) || a.naam.toLowerCase().includes(term)),
    );
    return groepen
      .map((g) => ({ groep: g, artikelen: gevonden.filter((a) => a.groep_id === g.id) }))
      .filter((g) => g.artikelen.length > 0);
  }, [groepen, artikelen, zoek, filter]);

  const aantal = perGroep.reduce((som, g) => som + g.artikelen.length, 0);

  return (
    <>
      <div className="sticky top-0 z-10 bg-white px-5 py-3 shadow-sm">
        <input
          type="search"
          value={zoek}
          onChange={(e) => setZoek(e.target.value)}
          placeholder="Zoek op code of omschrijving"
          aria-label="Zoek artikel"
          className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-base outline-none focus:border-merk-licht focus:ring-2 focus:ring-merk-licht/30"
        />
        <div className="-mx-5 mt-3 flex gap-2 overflow-x-auto px-5 pb-1" role="group" aria-label="Filter op groep">
          <FilterKnop actief={filter === "alle"} onClick={() => setFilter("alle")}>
            Alle
          </FilterKnop>
          <FilterKnop actief={filter === "favorieten"} onClick={() => setFilter("favorieten")}>
            ★ Favorieten
          </FilterKnop>
          {groepen.map((g) => (
            <FilterKnop key={g.id} actief={filter === g.id} onClick={() => setFilter(g.id)}>
              {g.nummer} {g.naam}
            </FilterKnop>
          ))}
        </div>
        <p className="mt-2 text-xs text-gray-500">
          {aantal} {aantal === 1 ? "artikel" : "artikelen"} · prijzen excl. btw
        </p>
      </div>

      {perGroep.length === 0 ? (
        <p className="px-5 py-10 text-center text-gray-500">
          {artikelen.length === 0 ? "Nog geen artikelen. Voeg je eerste artikel toe." : "Geen artikel gevonden."}
        </p>
      ) : (
        perGroep.map(({ groep, artikelen: lijst }) => (
          <section key={groep.id}>
            <h2 className="bg-merk-zacht px-5 py-2 text-sm font-semibold text-merk-donker">
              {groep.nummer} {groep.naam}
            </h2>
            <ul className="divide-y divide-gray-100">
              {lijst.map((a) => (
                <ArtikelRegel key={a.id} artikel={a} />
              ))}
            </ul>
          </section>
        ))
      )}
    </>
  );
}

function ArtikelRegel({ artikel }: { artikel: Prijsitem }) {
  const prijs = decimaalNaarCenten(artikel.verkoopprijs) ?? 0;
  const [, startTransition] = useTransition();
  const [favoriet, zetFavoriet] = useOptimistic(artikel.favoriet);

  return (
    <li className="flex items-center pr-2">
      <Link href={`/prijzen/${artikel.id}`} className="flex min-w-0 flex-1 items-center gap-3 px-5 py-3 hover:bg-merk-zacht">
        <span className="w-14 shrink-0 font-mono text-xs text-gray-500">{artikel.code}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium text-gray-900">{artikel.naam}</span>
          <span className="block text-xs text-gray-500">
            per {artikel.eenheid} · btw {artikel.btw}%
          </span>
        </span>
        <span className="shrink-0 text-right">
          <span className="block font-semibold">{toonBedrag(prijs)}</span>
          <span className="block text-xs text-gray-500">{toonBedrag(metBtw(prijs, artikel.btw))} incl.</span>
        </span>
      </Link>
      <button
        type="button"
        onClick={() =>
          startTransition(async () => {
            zetFavoriet(!favoriet);
            await favorietZetten(artikel.id, !favoriet);
          })
        }
        aria-pressed={favoriet}
        aria-label={favoriet ? "Niet meer als favoriet" : "Markeer als favoriet"}
        className={`flex h-11 w-11 shrink-0 items-center justify-center ${
          favoriet ? "text-amber-400" : "text-gray-300 hover:text-amber-400"
        }`}
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill={favoriet ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden>
          <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9L12 3Z" />
        </svg>
      </button>
    </li>
  );
}

function FilterKnop({
  actief,
  onClick,
  children,
}: {
  actief: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={actief}
      className={`shrink-0 whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-medium ${
        actief ? "bg-merk-donker text-white" : "bg-merk-zacht text-merk-donker hover:bg-merk-licht hover:text-white"
      }`}
    >
      {children}
    </button>
  );
}
