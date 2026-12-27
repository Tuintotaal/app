import Link from "next/link";
import { RouteIcoon } from "@/components/iconen";
import { afspraakAdres, afspraakLink, afspraakTitel, type Afspraak } from "@/lib/agenda";
import { routeLink } from "@/lib/klanten";
import { kortTijd } from "@/lib/registraties";

// Eén afspraak in een lijst: tijd, klant/project, plaats, notitie; met route- en wijzigknop.
export default function AfspraakRegel({ afspraak: a, wijzigen = true }: { afspraak: Afspraak; wijzigen?: boolean }) {
  const adres = afspraakAdres(a);
  const route = routeLink(adres);

  return (
    <li className="flex items-center gap-2 pr-2">
      <Link href={afspraakLink(a)} className="flex min-w-0 flex-1 items-start gap-3 px-5 py-3 hover:bg-merk-zacht">
        <span className="w-11 shrink-0 pt-0.5 text-sm font-semibold text-merk-donker">{kortTijd(a.begintijd) || "—"}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{afspraakTitel(a)}</span>
          <span className="block truncate text-xs text-gray-500">
            {[adres.adres, adres.plaats].filter(Boolean).join(", ") || (a.project ? "" : "Klant, nog geen project")}
          </span>
          {a.notitie && <span className="mt-0.5 block text-xs text-gray-700">{a.notitie}</span>}
        </span>
      </Link>
      {route && (
        <a
          href={route}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Route naar ${afspraakTitel(a)}`}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-merk-zacht text-merk-donker hover:bg-merk-licht hover:text-white"
        >
          <RouteIcoon />
        </a>
      )}
      {wijzigen && (
        <Link
          href={`/agenda/${a.id}`}
          aria-label="Afspraak wijzigen"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-gray-500 hover:bg-gray-100"
        >
          ✎
        </Link>
      )}
    </li>
  );
}
