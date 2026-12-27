"use client";

import { useState, useTransition } from "react";
import { vandaagIso } from "@/lib/datum";
import { factuurBetaaldZetten } from "../acties";

// Betaald/open zetten. Bij een creditfactuur: terugbetaald/verrekend.
export default function BetaaldKnop({ id, betaald, isCredit = false }: { id: string; betaald: boolean; isCredit?: boolean }) {
  const [bezig, startTransition] = useTransition();
  const [fout, setFout] = useState<string | null>(null);

  function wissel() {
    if (betaald && !window.confirm(isCredit ? "Deze creditfactuur weer op 'terug te betalen' zetten?" : "Deze factuur weer op 'open' (niet betaald) zetten?")) return;
    startTransition(async () => {
      const resultaat = await factuurBetaaldZetten(id, !betaald, vandaagIso());
      if (resultaat.fout) setFout(resultaat.fout);
    });
  }

  const label = isCredit
    ? betaald ? "Toch nog niet terugbetaald" : "✓ Terugbetaald / verrekend"
    : betaald ? "Toch niet betaald" : "✓ Markeer als betaald";

  return (
    <div>
      <button
        type="button"
        onClick={wissel}
        disabled={bezig}
        className={`rounded-lg px-4 py-2.5 text-sm font-semibold disabled:opacity-50 ${
          betaald ? "border border-gray-300 text-gray-700 hover:bg-gray-50" : "bg-merk-donker text-white hover:bg-merk-licht"
        }`}
      >
        {bezig ? "Bezig…" : label}
      </button>
      {fout && <p role="alert" className="mt-2 text-sm text-red-700">{fout}</p>}
    </div>
  );
}
