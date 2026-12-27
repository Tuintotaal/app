"use client";

import { useState, useTransition } from "react";

// Rode knop die eerst om bevestiging vraagt en daarna de meegegeven actie uitvoert.
export default function VerwijderKnop({
  actie,
  vraag,
  label,
}: {
  actie: () => Promise<{ fout?: string } | void>;
  vraag: string;
  label: string;
}) {
  const [bezig, startTransition] = useTransition();
  const [fout, setFout] = useState<string | null>(null);

  function verwijderen() {
    if (!window.confirm(vraag)) return;
    startTransition(async () => {
      const resultaat = await actie();
      if (resultaat?.fout) setFout(resultaat.fout);
    });
  }

  return (
    <div className="border-t border-gray-200 pt-6">
      {fout && (
        <p role="alert" className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {fout}
        </p>
      )}
      <button
        type="button"
        onClick={verwijderen}
        disabled={bezig}
        className="w-full rounded-lg border border-red-300 py-3 text-base font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
      >
        {bezig ? "Bezig met verwijderen…" : label}
      </button>
    </div>
  );
}
