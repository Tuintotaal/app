import type { Metadata } from "next";
import PaginaKop from "@/components/PaginaKop";
import ArtikelFormulier from "../ArtikelFormulier";
import { haalGroepen } from "../haalPrijslijst";

export const metadata: Metadata = { title: "Nieuw artikel" };

export default async function NieuwArtikelPagina({ searchParams }: PageProps<"/prijzen/nieuw">) {
  const { groep } = await searchParams;
  const groepen = await haalGroepen();

  return (
    <div className="flex flex-1 flex-col">
      <PaginaKop titel="Nieuw artikel" terug={{ href: "/prijzen", label: "Prijslijst" }} />
      <main className="mx-auto w-full max-w-xl px-5 py-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <ArtikelFormulier groepen={groepen} groepId={typeof groep === "string" ? groep : undefined} />
      </main>
    </div>
  );
}
