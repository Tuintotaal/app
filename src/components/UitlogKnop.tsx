"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { maakSupabaseClient } from "@/lib/supabase/client";

export default function UitlogKnop() {
  const router = useRouter();
  const [bezig, setBezig] = useState(false);

  async function uitloggen() {
    setBezig(true);
    await maakSupabaseClient().auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={uitloggen}
      disabled={bezig}
      className="flex w-full flex-col items-center gap-1.5 rounded-2xl border border-gray-200 py-3 text-sm font-semibold text-gray-600 hover:bg-gray-50 disabled:opacity-60"
    >
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4" />
        <path d="M10 16l-4-4 4-4M6 12h9" />
      </svg>
      {bezig ? "Bezig…" : "Uitloggen"}
    </button>
  );
}
