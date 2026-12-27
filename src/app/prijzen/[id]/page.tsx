import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PaginaKop from "@/components/PaginaKop";
import VerwijderKnop from "@/components/VerwijderKnop";
import { PRIJSITEM_VELDEN, type Prijsitem } from "@/lib/prijzen";
import { maakSupabaseServerClient } from "@/lib/supabase/server";
import { artikelVerwijderen } from "../acties";
import ArtikelFormulier from "../ArtikelFormulier";
import { haalGroepen } from "../haalPrijslijst";

export const metadata: Metadata = { title: "Artikel wijzigen" };

export default async function ArtikelPagina({ params }: PageProps<"/prijzen/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await maakSupabaseServerClient();
  const [{ data }, groepen] = await Promise.all([
    supabase.from("prijsitems").select(PRIJSITEM_VELDEN).eq("id", id).maybeSingle(),
    haalGroepen(),
  ]);
  const artikel = data as Prijsitem | null;
  if (!artikel) notFound();

  return (
    <div className="flex flex-1 flex-col">
      <PaginaKop titel={`${artikel.code} ${artikel.naam}`} terug={{ href: "/prijzen", label: "Prijslijst" }} />
      <main className="mx-auto flex w-full max-w-xl flex-col gap-8 px-5 py-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <ArtikelFormulier groepen={groepen} artikel={artikel} />
        <VerwijderKnop
          actie={artikelVerwijderen.bind(null, artikel.id)}
          vraag={`Weet je zeker dat je ${artikel.code} "${artikel.naam}" wilt verwijderen?`}
          label="Artikel verwijderen"
        />
      </main>
    </div>
  );
}
