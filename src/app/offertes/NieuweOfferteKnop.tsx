"use client";

import { useState, useTransition } from "react";
import { offerteMaken } from "./acties";

export default function NieuweOfferteKnop({ projectId }: { projectId: string }) {
  const [bezig, startTransition] = useTransition();
  const [fout, setFout] = useState<string | null>(null);

  return (
    <>
      <button
        type="button"
        disabled={bezig}
        onClick={() =>
          startTransition(async () => {
            const resultaat = await offerteMaken(projectId);
            if (resultaat?.fout) setFout(resultaat.fout);
          })
        }
        className="mt-3 flex w-full items-center justify-center rounded-xl bg-merk-zacht py-2.5 font-semibold text-merk-donker hover:bg-merk-licht hover:text-white disabled:opacity-60"
      >
        {bezig ? "Bezig…" : "+ Nieuwe offerte"}
      </button>
      {fout && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {fout}
        </p>
      )}
    </>
  );
}
