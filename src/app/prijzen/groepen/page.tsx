import type { Metadata } from "next";
import PaginaKop from "@/components/PaginaKop";
import VerwijderKnop from "@/components/VerwijderKnop";
import { groepVerwijderen } from "../acties";
import { haalGroepen } from "../haalPrijslijst";
import GroepFormulier from "./GroepFormulier";

export const metadata: Metadata = { title: "Groepen" };

export default async function GroepenPagina() {
  const groepen = await haalGroepen();

  return (
    <div className="flex flex-1 flex-col">
      <PaginaKop titel="Groepen" terug={{ href: "/prijzen", label: "Prijslijst" }} />
      <main className="mx-auto flex w-full max-w-xl flex-col gap-4 px-5 py-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <p className="text-sm text-gray-600">
          De standaard-opslag en btw worden automatisch ingevuld bij een nieuw artikel in de groep.
        </p>

        {groepen.map((g) => (
          <details key={g.id} className="group rounded-2xl border border-gray-200 bg-white">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4">
              <span className="font-semibold text-gray-900">
                <span className="mr-2 font-mono text-sm text-gray-500">{g.nummer}</span>
                {g.naam}
              </span>
              <span className="shrink-0 text-sm text-gray-500">
                {String(Number(g.standaard_opslag)).replace(".", ",")}% · btw {g.standaard_btw}%
                <span className="ml-2 inline-block transition group-open:rotate-90">›</span>
              </span>
            </summary>
            <div className="flex flex-col gap-6 border-t border-gray-100 p-4">
              <GroepFormulier groep={g} />
              <VerwijderKnop
                actie={groepVerwijderen.bind(null, g.id)}
                vraag={`Weet je zeker dat je groep ${g.nummer} "${g.naam}" wilt verwijderen?`}
                label="Groep verwijderen"
              />
            </div>
          </details>
        ))}

        <section className="rounded-2xl border border-dashed border-merk-licht bg-merk-zacht p-4">
          <h2 className="mb-3 font-semibold text-merk-donker">Nieuwe groep</h2>
          <GroepFormulier />
        </section>
      </main>
    </div>
  );
}
