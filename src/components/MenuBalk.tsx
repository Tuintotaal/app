"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { meerItems, menuItems } from "./menu";
import UitlogKnop from "./UitlogKnop";

const isActief = (pad: string, href: string) => (href === "/" ? pad === "/" : pad.startsWith(href));

// Menubalk onderaan elk scherm, zoals een gewone telefoon-app.
// "Meer" klapt een paneel uit met Start, Facturen, Uren, Personeel, Prijslijst, Bedrijf en Uitloggen.
export default function MenuBalk() {
  const pad = usePathname();
  const [open, setOpen] = useState(false);
  const [vorigPad, setVorigPad] = useState(pad);

  // Paneel sluiten zodra je naar een andere pagina gaat.
  if (pad !== vorigPad) {
    setVorigPad(pad);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const sluit = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", sluit);
    return () => window.removeEventListener("keydown", sluit);
  }, [open]);

  const meerActief = meerItems.some((i) => i.href !== "/" && isActief(pad, i.href));
  const knop = (actief: boolean) =>
    `flex w-full flex-col items-center gap-1 py-2 text-xs font-medium ${actief ? "text-merk-donker" : "text-gray-500 hover:text-merk-licht"}`;

  return (
    <>
      {open && (
        <div className="fixed inset-0 z-40 bg-black/30" onClick={() => setOpen(false)} aria-hidden />
      )}

      <nav aria-label="Hoofdmenu" className="fixed inset-x-0 bottom-0 z-50 border-t border-gray-200 bg-white pb-[env(safe-area-inset-bottom)]">
        {open && (
          <div id="meer-menu" className="mx-auto max-w-md border-b border-gray-100 px-4 pt-4 pb-3">
            <ul className="grid grid-cols-3 gap-3">
              {meerItems.map((item) => {
                const actief = isActief(pad, item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={actief ? "page" : undefined}
                      onClick={() => setOpen(false)}
                      className={`flex flex-col items-center gap-1.5 rounded-2xl py-3 text-sm font-semibold ${
                        actief ? "bg-merk-donker text-white" : "bg-merk-zacht text-merk-donker hover:bg-merk-licht hover:text-white"
                      }`}
                    >
                      {item.icoon}
                      {item.label}
                    </Link>
                  </li>
                );
              })}
              <li>
                <UitlogKnop />
              </li>
            </ul>
          </div>
        )}

        <ul className="mx-auto grid max-w-md grid-cols-5">
          {menuItems.map((item) => {
            const actief = isActief(pad, item.href);
            return (
              <li key={item.href}>
                <Link href={item.href} aria-current={actief ? "page" : undefined} className={knop(actief)}>
                  {item.icoon}
                  {item.label}
                </Link>
              </li>
            );
          })}
          <li>
            <button
              type="button"
              onClick={() => setOpen((o) => !o)}
              aria-expanded={open}
              aria-controls="meer-menu"
              className={knop(open || meerActief)}
            >
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
                {open ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
              </svg>
              {open ? "Sluiten" : "Meer"}
            </button>
          </li>
        </ul>
      </nav>
    </>
  );
}
