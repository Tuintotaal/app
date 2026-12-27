import Link from "next/link";
import { toonDatum, vandaagIso } from "@/lib/datum";
import { statusWeergave, type FactuurStatus } from "@/lib/facturen";
import { toonBedrag } from "@/lib/geld";

export type FactuurKort = {
  id: string;
  factuurnummer: string;
  datum: string;
  vervaldatum: string;
  status: FactuurStatus;
  credit_van: string | null;
  klantNaam?: string;
  totaalIncl: number;
};

// Lijst van facturen (en creditfacturen) met hun status.
export default function FacturenLijst({ facturen, toonKlant = false }: { facturen: FactuurKort[]; toonKlant?: boolean }) {
  if (facturen.length === 0) return <p className="text-sm text-gray-500">Nog geen facturen.</p>;
  const vandaag = vandaagIso();

  return (
    <ul className="-mx-4 divide-y divide-gray-100">
      {facturen.map((f) => {
        const isCredit = f.credit_van !== null;
        const weergave = statusWeergave(f.status, isCredit, f.vervaldatum, vandaag);
        const doorgestreept = f.status === "vervallen" || f.status === "gecrediteerd";
        return (
          <li key={f.id}>
            <Link href={`/facturen/${f.id}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-merk-zacht">
              <span className="min-w-0 flex-1">
                <span className="block font-medium">
                  {f.factuurnummer}
                  {isCredit && <span className="ml-1.5 rounded bg-blue-50 px-1.5 py-0.5 text-xs font-semibold text-blue-700">Credit</span>}
                  {toonKlant && f.klantNaam && <span className="font-normal text-gray-600"> · {f.klantNaam}</span>}
                </span>
                <span className="block text-xs text-gray-500">{toonDatum(f.datum)}</span>
              </span>
              <span className="shrink-0 text-right">
                <span className={`block font-semibold ${doorgestreept ? "text-gray-400 line-through" : ""}`}>{toonBedrag(f.totaalIncl)}</span>
                <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${weergave.kleur}`}>{weergave.label}</span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
