// To do's: taken, los of bij een project, optioneel met een datum.

export type Todo = {
  id: string;
  tekst: string;
  datum: string | null;
  klaar: boolean;
  klaar_op: string | null;
  project: { id: string; naam: string; klant: { naam: string } | null } | null;
};

export const TODO_VELDEN = "id, tekst, datum, klaar, klaar_op, project:projecten(id, naam, klant:klanten(naam))";

// Open taken: met datum eerst (vroegste bovenaan), daarna zonder datum (nieuwste bovenaan).
export function sorteerOpen(lijst: Todo[]): Todo[] {
  return [...lijst].sort((a, b) => {
    if (a.datum && b.datum) return a.datum.localeCompare(b.datum);
    if (a.datum) return -1;
    if (b.datum) return 1;
    return 0;
  });
}
