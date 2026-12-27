"use client";

import { useOptimistic, useTransition } from "react";
import { favorietZetten } from "./acties";

// Ster om een project als favoriet te markeren.
export default function FavorietKnop({
  id,
  favoriet,
  licht = false,
}: {
  id: string;
  favoriet: boolean;
  licht?: boolean; // witte ster op de groene balk
}) {
  const [, startTransition] = useTransition();
  const [actief, zetActief] = useOptimistic(favoriet);

  function wissel() {
    startTransition(async () => {
      zetActief(!actief);
      await favorietZetten(id, !actief);
    });
  }

  const kleur = actief
    ? "text-amber-400"
    : licht
      ? "text-white/70 hover:text-white"
      : "text-gray-300 hover:text-amber-400";

  return (
    <button
      type="button"
      onClick={wissel}
      aria-pressed={actief}
      aria-label={actief ? "Niet meer als favoriet" : "Markeer als favoriet"}
      className={`flex h-11 w-11 shrink-0 items-center justify-center ${kleur}`}
    >
      <svg width="24" height="24" viewBox="0 0 24 24" fill={actief ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden>
        <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9L12 3Z" />
      </svg>
    </button>
  );
}
