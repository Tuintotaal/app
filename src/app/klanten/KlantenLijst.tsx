"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { BelIcoon, RouteIcoon } from "@/components/iconen";
import { belLink, routeLink, type Klant } from "@/lib/klanten";

// Zoekbare lijst van alle klanten.
export default function KlantenLijst({ klanten }: { klanten: Klant[] }) {
  const [zoek, setZoek] = useState("");

  const gevonden = useMemo(() => {
    const term = zoek.trim().toLowerCase();
    if (!term) return klanten;
    return klanten.filter((k) =>
      [k.naam, k.plaats, k.adres, k.postcode, String(k.klantnummer)]
        .filter(Boolean)
        .some((tekst) => tekst!.toLowerCase().includes(term)),
    );
  }, [klanten, zoek]);

  return (
    <>
      <div className="sticky top-0 z-10 bg-white px-5 py-3 shadow-sm">
        <input
          type="search"
          value={zoek}
          onChange={(e) => setZoek(e.target.value)}
          placeholder="Zoek op naam of plaats"
          aria-label="Zoek klant"
          className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-base outline-none focus:border-merk-licht focus:ring-2 focus:ring-merk-licht/30"
        />
        <p className="mt-2 text-xs text-gray-500">
          {gevonden.length} {gevonden.length === 1 ? "klant" : "klanten"}
        </p>
      </div>

      {gevonden.length === 0 ? (
        <p className="px-5 py-10 text-center text-gray-500">
          {klanten.length === 0 ? "Nog geen klanten. Voeg je eerste klant toe." : "Geen klant gevonden."}
        </p>
      ) : (
        <ul className="divide-y divide-gray-100">
          {gevonden.map((klant) => (
            <KlantRegel key={klant.id} klant={klant} />
          ))}
        </ul>
      )}
    </>
  );
}

function KlantRegel({ klant }: { klant: Klant }) {
  const route = routeLink(klant);

  return (
    <li className="flex items-center gap-2 pr-3">
      <Link href={`/klanten/${klant.id}`} className="min-w-0 flex-1 px-5 py-3 hover:bg-merk-zacht">
        <p className="truncate font-semibold text-gray-900">{klant.naam}</p>
        <p className="truncate text-sm text-gray-500">
          {[klant.adres, klant.plaats].filter(Boolean).join(", ") || "Geen adres"}
        </p>
      </Link>
      {klant.telefoon && (
        <a
          href={belLink(klant.telefoon)}
          aria-label={`Bel ${klant.naam}`}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-merk-zacht text-merk-donker hover:bg-merk-licht hover:text-white"
        >
          <BelIcoon />
        </a>
      )}
      {route && (
        <a
          href={route}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Route naar ${klant.naam}`}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-merk-zacht text-merk-donker hover:bg-merk-licht hover:text-white"
        >
          <RouteIcoon />
        </a>
      )}
    </li>
  );
}
