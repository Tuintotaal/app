import "server-only";
import { sorteerOpen, TODO_VELDEN, type Todo } from "@/lib/todos";
import { maakSupabaseServerClient } from "@/lib/supabase/server";
import type { ProjectKeuze } from "./TodoToevoegen";

// Open taken (optioneel van één project) en de laatst afgeronde.
export async function haalTodos(projectId?: string): Promise<{ open: Todo[]; afgerond: Todo[] }> {
  const supabase = await maakSupabaseServerClient();
  let open = supabase.from("todos").select(TODO_VELDEN).eq("klaar", false).order("aangemaakt_op", { ascending: false });
  let afgerond = supabase.from("todos").select(TODO_VELDEN).eq("klaar", true).order("klaar_op", { ascending: false }).limit(20);
  if (projectId) {
    open = open.eq("project_id", projectId);
    afgerond = afgerond.eq("project_id", projectId);
  }
  const [{ data: o }, { data: a }] = await Promise.all([open, afgerond]);
  return { open: sorteerOpen((o ?? []) as unknown as Todo[]), afgerond: (a ?? []) as unknown as Todo[] };
}

// Lopende projecten voor het keuzemenu, op klantnaam.
export async function haalProjectKeuzes(): Promise<ProjectKeuze[]> {
  const supabase = await maakSupabaseServerClient();
  const { data } = await supabase.from("projecten").select("id, naam, status, klant:klanten(naam)").eq("status", "lopend");
  return ((data ?? []) as unknown as { id: string; naam: string; klant: { naam: string } | null }[])
    .map((p) => ({ id: p.id, label: `${p.klant?.naam ?? "?"} · ${p.naam}` }))
    .sort((a, b) => a.label.localeCompare(b.label, "nl", { sensitivity: "base" }));
}
