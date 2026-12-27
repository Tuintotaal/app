import { BEDRIJFSNAAM } from "@/lib/huisstijl";
import type { Metadata } from "next";
import Image from "next/image";
import InlogFormulier from "./InlogFormulier";

export const metadata: Metadata = { title: "Inloggen" };

export default function InlogPagina() {
  return (
    <main className="flex flex-1 flex-col items-center bg-merk-zacht px-5 pt-[max(2.5rem,env(safe-area-inset-top))] pb-10">
      <Image
        src="/logo.png"
        alt={BEDRIJFSNAAM}
        width={640}
        height={640}
        priority
        className="h-auto w-40 sm:w-48"
      />
      <InlogFormulier />
    </main>
  );
}
