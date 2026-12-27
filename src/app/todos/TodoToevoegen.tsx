"use client";

import { useActionState, useEffect, useRef } from "react";
import { todoToevoegen, type Resultaat } from "./acties";

export type ProjectKeuze = { id: string; label: string };

const veld =
  "rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-base outline-none focus:border-merk-licht focus:ring-2 focus:ring-merk-licht/30";

// Snel een taak toevoegen. Met vastProject hoort de taak altijd bij dat project.
export default function TodoToevoegen({ projecten = [], vastProject }: { projecten?: ProjectKeuze[]; vastProject?: string }) {
  const [status, actie, bezig] = useActionState<Resultaat, FormData>(todoToevoegen, {});
  const tekstVeld = useRef<HTMLInputElement>(null);

  // Na toevoegen meteen klaar voor de volgende taak.
  useEffect(() => {
    if (status.gelukt) tekstVeld.current?.focus();
  }, [status]);

  return (
    <form action={actie} className="flex flex-col gap-2">
      {vastProject && <input type="hidden" name="project_id" value={vastProject} />}
      <div className="flex gap-2">
        <input
          ref={tekstVeld}
          name="tekst"
          required
          autoComplete="off"
          placeholder="Nieuwe taak, bijv. aanhanger laten keuren"
          aria-label="Nieuwe taak"
          className={`${veld} min-w-0 flex-1`}
        />
        <button type="submit" disabled={bezig} className="shrink-0 rounded-lg bg-merk-donker px-4 font-semibold text-white hover:bg-merk-licht disabled:opacity-60">
          {bezig ? "…" : "+ Toevoegen"}
        </button>
      </div>
      <div className={`grid gap-2 ${vastProject ? "grid-cols-1" : "grid-cols-2"}`}>
        <label className="flex flex-col text-xs text-gray-500">
          Datum (mag leeg)
          <input type="date" name="datum" className={veld} />
        </label>
        {!vastProject && (
          <label className="flex flex-col text-xs text-gray-500">
            Project (mag leeg)
            <select name="project_id" defaultValue="" className={veld}>
              <option value="">Los, geen project</option>
              {projecten.map((p) => (
                <option key={p.id} value={p.id}>{p.label}</option>
              ))}
            </select>
          </label>
        )}
      </div>
      {status.fout && <p role="alert" className="text-sm text-red-700">{status.fout}</p>}
    </form>
  );
}
