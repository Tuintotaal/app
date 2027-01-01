"use client";

import type { Betaalconditie } from "@/lib/facturen";

// Keuze op de factuur: binnen de betaaltermijn, of vóór aanvang van de werkzaamheden.
export default function BetaalconditieKeuze({
  waarde,
  onKies,
  betaaltermijn,
}: {
  waarde: Betaalconditie;
  onKies: (c: Betaalconditie) => void;
  betaaltermijn: number;
}) {
  return (
    <label className="flex flex-col gap-1 text-sm font-medium text-gray-700 sm:col-span-2">
      Betalingsconditie
      <select
        value={waarde}
        onChange={(e) => onKies(e.target.value as Betaalconditie)}
        className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-base outline-none focus:border-merk-licht focus:ring-2 focus:ring-merk-licht/30"
      >
        <option value="termijn">Betalen binnen {betaaltermijn} dagen</option>
        <option value="voor_aanvang">Betalen vóór aanvang van de werkzaamheden</option>
      </select>
    </label>
  );
}
