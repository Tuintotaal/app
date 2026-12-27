import type { Metadata } from "next";
import Link from "next/link";
import MenuBalk from "@/components/MenuBalk";
import PaginaKop from "@/components/PaginaKop";
import { haalArtikelen, haalGroepen } from "./haalPrijslijst";
import PrijsLijst from "./PrijsLijst";

export const metadata: Metadata = { title: "Prijslijst" };

export default async function PrijzenPagina() {
  const [groepen, { artikelen, fout }] = await Promise.all([haalGroepen(), haalArtikelen()]);

  return (
    <div className="flex flex-1 flex-col pb-24">
      <PaginaKop
        titel="Prijslijst"
        rechts={
          <Link
            href="/prijzen/nieuw"
            className="shrink-0 rounded-lg bg-merk-licht px-3 py-2 text-sm font-semibold text-white hover:bg-white hover:text-merk-donker"
          >
            + Nieuw artikel
          </Link>
        }
      />

      <div className="flex justify-end px-5 pt-3">
        <Link href="/prijzen/groepen" className="text-sm font-medium text-merk-donker underline-offset-4 hover:underline">
          Groepen en standaard-opslag beheren →
        </Link>
      </div>

      {fout ? (
        <p role="alert" className="m-5 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          De prijslijst kon niet worden geladen. Controleer je internetverbinding en probeer het opnieuw.
        </p>
      ) : (
        <PrijsLijst groepen={groepen} artikelen={artikelen} />
      )}

      <MenuBalk />
    </div>
  );
}
