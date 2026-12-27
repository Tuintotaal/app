"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { decimaalNaarCenten, toonBedrag } from "@/lib/geld";
import type { Prijsgroep, Prijsitem } from "@/lib/prijzen";

// Venster om een artikel uit de prijslijst te kiezen. Favorieten staan bovenaan.
export default function ArtikelKiezer({
  groepen,
  artikelen,
  onKies,
  onSluit,
}: {
  groepen: Prijsgroep[];
  artikelen: Prijsitem[];
  onKies: (artikel: Prijsitem) => void;
  onSluit: () => void;
}) {
  const [zoek, setZoek] = useState("");
  const [groep, setGroep] = useState("alle");
  const zoekVeld = useRef<HTMLInputElement>(null);

  useEffect(() => {
    zoekVeld.current?.focus();
    const sluitMetEscape = (e: KeyboardEvent) => e.key === "Escape" && onSluit();
    window.addEventListener("keydown", sluitMetEscape);
    return () => window.removeEventListener("keydown", sluitMetEscape);
  }, [onSluit]);

  const gevonden = useMemo(() => {
    const term = zoek.trim().toLowerCase();
    return artikelen
      .filter((a) => groep === "alle" || a.groep_id === groep)
      .filter((a) => !term || a.code.toLowerCase().includes(term) || a.naam.toLowerCase().includes(term))
      .sort((a, b) => Number(b.favoriet) - Number(a.favoriet) || a.code.localeCompare(b.code));
  }, [artikelen, zoek, groep]);

  return (
    <div role="dialog" aria-modal="true" aria-label="Artikel kiezen" className="fixed inset-0 z-50 flex flex-col bg-black/40 sm:items-center sm:justify-center sm:p-6">
      <div className="flex min-h-0 flex-1 flex-col bg-white sm:max-h-[85vh] sm:w-full sm:max-w-2xl sm:flex-none sm:rounded-2xl">
        <div className="flex items-center justify-between gap-3 bg-merk-donker px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 text-white sm:rounded-t-2xl">
          <h2 className="text-lg font-semibold">Kies uit prijslijst</h2>
          <button type="button" onClick={onSluit} className="rounded-lg bg-white/15 px-3 py-1.5 text-sm font-semibold">
            Sluiten
          </button>
        </div>
        <div className="border-b border-gray-200 p-3">
          <input
            ref={zoekVeld}
            type="search"
            value={zoek}
            onChange={(e) => setZoek(e.target.value)}
            placeholder="Zoek op code of omschrijving"
            className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-base outline-none focus:border-merk-licht focus:ring-2 focus:ring-merk-licht/30"
          />
          <select
            value={groep}
            onChange={(e) => setGroep(e.target.value)}
            aria-label="Groep"
            className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
          >
            <option value="alle">Alle groepen</option>
            {groepen.map((g) => (
              <option key={g.id} value={g.id}>
                {g.nummer} {g.naam}
              </option>
            ))}
          </select>
        </div>
        <ul className="min-h-0 flex-1 divide-y divide-gray-100 overflow-y-auto">
          {gevonden.length === 0 && <li className="p-6 text-center text-gray-500">Geen artikel gevonden.</li>}
          {gevonden.map((a) => (
            <li key={a.id}>
              <button
                type="button"
                onClick={() => onKies(a)}
                className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-merk-zacht"
              >
                <span className="w-14 shrink-0 font-mono text-xs text-gray-500">{a.code}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">
                    {a.favoriet && <span className="text-amber-400">★ </span>}
                    {a.naam}
                  </span>
                  <span className="block text-xs text-gray-500">
                    per {a.eenheid} · btw {a.btw}%
                  </span>
                </span>
                <span className="shrink-0 font-semibold">{toonBedrag(decimaalNaarCenten(a.verkoopprijs) ?? 0)}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
