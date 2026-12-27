import type { Metadata } from "next";
import MenuBalk from "@/components/MenuBalk";
import PaginaKop from "@/components/PaginaKop";
import { vandaagIso } from "@/lib/datum";
import { toonBedrag } from "@/lib/geld";
import FacturenLijst from "./FacturenLijst";
import { haalFacturen } from "./haalFacturen";

export const metadata: Metadata = { title: "Facturen" };

export default async function FacturenPagina() {
  const facturen = await haalFacturen();
  const vandaag = vandaagIso();
  const open = facturen.filter((f) => f.status === "open" && !f.credit_van);
  const teLaat = open.filter((f) => f.vervaldatum < vandaag);
  const terugTeBetalen = facturen.filter((f) => f.status === "open" && f.credit_van);
  const som = (lijst: typeof facturen) => lijst.reduce((s, f) => s + f.totaalIncl, 0);

  return (
    <div className="flex flex-1 flex-col pb-24">
      <PaginaKop titel="Facturen" />
      <main className="mx-auto flex w-full max-w-xl flex-col gap-5 px-5 py-5">
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-amber-50 p-4">
            <p className="text-sm text-amber-800">Openstaand ({open.length})</p>
            <p className="text-xl font-semibold text-amber-900">{toonBedrag(som(open))}</p>
          </div>
          <div className="rounded-2xl bg-red-50 p-4">
            <p className="text-sm text-red-700">Te laat ({teLaat.length})</p>
            <p className="text-xl font-semibold text-red-800">{toonBedrag(som(teLaat))}</p>
          </div>
        </div>
        {terugTeBetalen.length > 0 && (
          <div className="rounded-2xl bg-blue-50 p-4">
            <p className="text-sm text-blue-700">Creditfacturen nog terug te betalen ({terugTeBetalen.length})</p>
            <p className="text-xl font-semibold text-blue-800">{toonBedrag(-som(terugTeBetalen))}</p>
          </div>
        )}
        <p className="text-sm text-gray-600">
          Een factuur maak je vanaf een project: <strong>Factuur maken</strong> bij het blok Facturen.
        </p>
        <section className="rounded-2xl border border-gray-200 bg-white p-4">
          <FacturenLijst facturen={facturen} toonKlant />
        </section>
      </main>
      <MenuBalk />
    </div>
  );
}
