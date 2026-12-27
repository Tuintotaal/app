"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { maakSupabaseClient } from "@/lib/supabase/client";

export default function InlogFormulier() {
  const router = useRouter();
  const [bezig, setBezig] = useState(false);
  const [fout, setFout] = useState<string | null>(null);

  async function inloggen(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBezig(true);
    setFout(null);

    const formulier = new FormData(event.currentTarget);
    const { error } = await maakSupabaseClient().auth.signInWithPassword({
      email: String(formulier.get("email") ?? "").trim(),
      password: String(formulier.get("wachtwoord") ?? ""),
    });

    if (error) {
      setFout(
        error.status === 400
          ? "E-mailadres of wachtwoord klopt niet."
          : "Inloggen lukt nu niet. Controleer je internetverbinding en probeer het opnieuw.",
      );
      setBezig(false);
      return;
    }

    router.replace("/");
    router.refresh();
  }

  return (
    <form
      onSubmit={inloggen}
      className="mt-8 flex w-full max-w-sm flex-col gap-4 rounded-2xl bg-white p-6 shadow-sm"
    >
      <h1 className="text-xl font-semibold text-merk-donker">Inloggen</h1>

      <label className="flex flex-col gap-1 text-sm font-medium">
        E-mailadres
        <input
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          className="rounded-lg border border-gray-300 px-3 py-3 text-base outline-none focus:border-merk-licht focus:ring-2 focus:ring-merk-licht/30"
        />
      </label>

      <label className="flex flex-col gap-1 text-sm font-medium">
        Wachtwoord
        <input
          name="wachtwoord"
          type="password"
          autoComplete="current-password"
          required
          className="rounded-lg border border-gray-300 px-3 py-3 text-base outline-none focus:border-merk-licht focus:ring-2 focus:ring-merk-licht/30"
        />
      </label>

      {fout && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {fout}
        </p>
      )}

      <button
        type="submit"
        disabled={bezig}
        className="mt-2 rounded-lg bg-merk-donker py-3 text-base font-semibold text-white transition hover:bg-merk-licht disabled:opacity-60"
      >
        {bezig ? "Bezig met inloggen…" : "Inloggen"}
      </button>
    </form>
  );
}
