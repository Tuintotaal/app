import type { Metadata } from "next";
import MenuBalk from "@/components/MenuBalk";
import PaginaKop from "@/components/PaginaKop";
import { haalProjectKeuzes, haalTodos } from "./gegevens";
import TodoLijst from "./TodoLijst";
import TodoToevoegen from "./TodoToevoegen";

export const metadata: Metadata = { title: "To do's" };

export default async function TodosPagina() {
  const [{ open, afgerond }, projecten] = await Promise.all([haalTodos(), haalProjectKeuzes()]);

  return (
    <div className="flex flex-1 flex-col pb-28">
      <PaginaKop titel="To do's" />
      <main className="mx-auto flex w-full max-w-xl flex-col gap-5 px-5 py-5">
        <section className="rounded-2xl border border-gray-200 bg-white p-4">
          <TodoToevoegen projecten={projecten} />
        </section>

        <section className="rounded-2xl border border-gray-200 bg-white p-4">
          <h2 className="mb-2 text-lg font-semibold text-merk-donker">Open ({open.length})</h2>
          <TodoLijst todos={open} projecten={projecten} leeg="Alles af! 🎉" />
        </section>

        {afgerond.length > 0 && (
          <details className="rounded-2xl border border-gray-200 bg-white p-4">
            <summary className="cursor-pointer font-semibold text-gray-600">Laatst afgerond ({afgerond.length})</summary>
            <div className="mt-2">
              <TodoLijst todos={afgerond} projecten={projecten} />
            </div>
          </details>
        )}
      </main>
      <MenuBalk />
    </div>
  );
}
