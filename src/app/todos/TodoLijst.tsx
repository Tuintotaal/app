"use client";

import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { korteDatum, vandaagIso } from "@/lib/datum";
import type { Todo } from "@/lib/todos";
import { todoAfvinken, todoVerwijderen, todoWijzigen } from "./acties";
import type { ProjectKeuze } from "./TodoToevoegen";

const veld =
  "rounded-lg border border-gray-300 bg-white px-3 py-2 text-base outline-none focus:border-merk-licht focus:ring-2 focus:ring-merk-licht/30";

export default function TodoLijst({
  todos,
  projecten = [],
  toonProject = true,
  leeg = "Geen open taken.",
}: {
  todos: Todo[];
  projecten?: ProjectKeuze[];
  toonProject?: boolean;
  leeg?: string;
}) {
  if (todos.length === 0) return <p className="text-sm text-gray-500">{leeg}</p>;
  return (
    <ul className="-mx-4 divide-y divide-gray-100">
      {todos.map((t) => (
        <TodoRegel key={t.id} todo={t} projecten={projecten} toonProject={toonProject} />
      ))}
    </ul>
  );
}

function TodoRegel({ todo, projecten, toonProject }: { todo: Todo; projecten: ProjectKeuze[]; toonProject: boolean }) {
  const [klaar, zetKlaar] = useOptimistic(todo.klaar);
  const [, startTransition] = useTransition();
  const [bewerken, setBewerken] = useState(false);
  const [tekst, setTekst] = useState(todo.tekst);
  const [datum, setDatum] = useState(todo.datum ?? "");
  const [projectId, setProjectId] = useState(todo.project?.id ?? "");
  const [fout, setFout] = useState<string | null>(null);
  const [bezig, startOpslaan] = useTransition();

  const vandaag = vandaagIso();
  const teLaat = !klaar && todo.datum !== null && todo.datum < vandaag;
  const isVandaag = !klaar && todo.datum === vandaag;

  function afvinken() {
    startTransition(async () => {
      zetKlaar(!klaar);
      await todoAfvinken(todo.id, !klaar);
    });
  }

  function opslaan() {
    setFout(null);
    startOpslaan(async () => {
      const r = await todoWijzigen(todo.id, { tekst, datum, projectId });
      if (r.fout) setFout(r.fout);
      else setBewerken(false);
    });
  }

  function verwijderen() {
    if (!window.confirm("Deze taak verwijderen?")) return;
    startOpslaan(async () => {
      const r = await todoVerwijderen(todo.id);
      if (r.fout) setFout(r.fout);
    });
  }

  if (bewerken) {
    return (
      <li className="flex flex-col gap-2 bg-merk-zacht px-4 py-3">
        <input value={tekst} onChange={(e) => setTekst(e.target.value)} aria-label="Taak" className={veld} />
        <div className="grid grid-cols-2 gap-2">
          <input type="date" value={datum} onChange={(e) => setDatum(e.target.value)} aria-label="Datum" className={veld} />
          <select value={projectId} onChange={(e) => setProjectId(e.target.value)} aria-label="Project" className={veld}>
            <option value="">Los, geen project</option>
            {todo.project && !projecten.some((p) => p.id === todo.project!.id) && (
              <option value={todo.project.id}>{todo.project.naam}</option>
            )}
            {projecten.map((p) => (
              <option key={p.id} value={p.id}>{p.label}</option>
            ))}
          </select>
        </div>
        {fout && <p role="alert" className="text-sm text-red-700">{fout}</p>}
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={opslaan} disabled={bezig} className="rounded-lg bg-merk-donker px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
            Opslaan
          </button>
          <button type="button" onClick={() => setBewerken(false)} className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700">
            Annuleren
          </button>
          <button type="button" onClick={verwijderen} disabled={bezig} className="ml-auto rounded-lg px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50">
            Verwijderen
          </button>
        </div>
      </li>
    );
  }

  return (
    <li className="flex items-start gap-3 px-4 py-2.5">
      <button
        type="button"
        onClick={afvinken}
        aria-pressed={klaar}
        aria-label={klaar ? "Nog niet klaar" : "Afvinken"}
        className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 ${
          klaar ? "border-merk-donker bg-merk-donker text-white" : "border-gray-300 hover:border-merk-licht"
        }`}
      >
        {klaar && "✓"}
      </button>
      <span className="min-w-0 flex-1">
        <span className={`block ${klaar ? "text-gray-400 line-through" : ""}`}>{todo.tekst}</span>
        {(todo.datum || (toonProject && todo.project)) && (
          <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-gray-500">
            {todo.datum && (
              <span className={`rounded-full px-2 py-0.5 font-semibold ${teLaat ? "bg-red-50 text-red-700" : isVandaag ? "bg-amber-50 text-amber-800" : "bg-gray-100 text-gray-600"}`}>
                {teLaat ? "Te laat · " : isVandaag ? "Vandaag · " : ""}
                {korteDatum(todo.datum)}
              </span>
            )}
            {toonProject && todo.project && (
              <Link href={`/projecten/${todo.project.id}`} className="truncate text-merk-donker underline-offset-2 hover:underline">
                {todo.project.klant ? `${todo.project.klant.naam} · ` : ""}
                {todo.project.naam}
              </Link>
            )}
          </span>
        )}
      </span>
      {!klaar && (
        <button type="button" onClick={() => setBewerken(true)} aria-label="Taak wijzigen" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-gray-500 hover:bg-gray-100">
          ✎
        </button>
      )}
    </li>
  );
}
