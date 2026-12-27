import type { Metadata } from "next";
import PaginaKop from "@/components/PaginaKop";
import KlantFormulier from "../KlantFormulier";

export const metadata: Metadata = { title: "Nieuwe klant" };

export default function NieuweKlantPagina() {
  return (
    <div className="flex flex-1 flex-col">
      <PaginaKop titel="Nieuwe klant" terug={{ href: "/klanten", label: "Klanten" }} />
      <main className="mx-auto w-full max-w-xl px-5 py-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <KlantFormulier />
      </main>
    </div>
  );
}
