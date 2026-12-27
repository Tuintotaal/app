import Link from "next/link";
import { toonDatum } from "@/lib/datum";
import { STATUS_KLEUR, STATUS_LABEL, type OfferteStatus } from "@/lib/offertes";

export type OfferteKort = {
  id: string;
  offertenummer: string;
  datum: string;
  status: OfferteStatus;
  projectNaam?: string;
};

// Korte lijst van offertes, voor op de project- en klantpagina.
export default function OffertesLijst({ offertes }: { offertes: OfferteKort[] }) {
  if (offertes.length === 0) return <p className="text-sm text-gray-500">Nog geen offertes.</p>;

  return (
    <ul className="-mx-4 divide-y divide-gray-100">
      {offertes.map((o) => (
        <li key={o.id}>
          <Link href={`/offertes/${o.id}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-merk-zacht">
            <span className="min-w-0 flex-1">
              <span className="block font-medium">{o.offertenummer}</span>
              <span className="block truncate text-xs text-gray-500">
                {toonDatum(o.datum)}
                {o.projectNaam && ` · ${o.projectNaam}`}
              </span>
            </span>
            <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_KLEUR[o.status]}`}>
              {STATUS_LABEL[o.status]}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
