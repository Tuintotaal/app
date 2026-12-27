import Link from "next/link";
import type { ReactNode } from "react";

// Groene balk bovenaan een pagina, met terugknop, titel en eventueel een knop rechts.
export default function PaginaKop({
  titel,
  terug = { href: "/", label: "Start" },
  rechts,
}: {
  titel: string;
  terug?: { href: string; label: string };
  rechts?: ReactNode;
}) {
  return (
    <header className="bg-merk-donker px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-4 text-white">
      <Link href={terug.href} className="text-sm text-white/80 hover:text-white">
        ← {terug.label}
      </Link>
      <div className="mt-1 flex items-center justify-between gap-3">
        <h1 className="truncate text-2xl font-semibold">{titel}</h1>
        {rechts}
      </div>
    </header>
  );
}
