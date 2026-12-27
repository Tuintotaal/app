import { BEDRIJFSNAAM } from "@/lib/huisstijl";
import Image from "next/image";
import Link from "next/link";
import AfspraakRegel from "@/components/AfspraakRegel";
import { menuItems } from "@/components/menu";
import MenuBalk from "@/components/MenuBalk";
import { AFSPRAAK_VELDEN, sorteerAfspraken, type Afspraak } from "@/lib/agenda";
import { dagenTussen, dagnaam, korteDatum, vandaagIso } from "@/lib/datum";
import { maakSupabaseServerClient } from "@/lib/supabase/server";

export default async function Startpagina() {
  const vandaag = vandaagIso();
  const supabase = await maakSupabaseServerClient();
  const [{ data }, { count: takenVandaag }, { data: bedrijf }, { data: isEigenaar }] = await Promise.all([
    supabase.from("afspraken").select(AFSPRAAK_VELDEN).eq("datum", vandaag),
    // Open taken voor vandaag of eerder (te laat).
    supabase.from("todos").select("id", { count: "exact", head: true }).eq("klaar", false).lte("datum", vandaag),
    supabase.from("bedrijf").select("laatste_backup_op").eq("id", 1).maybeSingle(),
    supabase.rpc("is_eigenaar"),
  ]);
  const afspraken = sorteerAfspraken((data ?? []) as unknown as Afspraak[]);

  // Herinnering: langer dan 30 dagen geen eigen back-up gedownload (Alles exporteren).
  const laatsteBackup = (bedrijf as { laatste_backup_op: string | null } | null)?.laatste_backup_op ?? null;
  const dagenSindsBackup = laatsteBackup ? dagenTussen(laatsteBackup.slice(0, 10), vandaag) : null;
  const backupHerinnering = Boolean(isEigenaar) && bedrijf !== null && (dagenSindsBackup === null || dagenSindsBackup > 30);

  return (
    <main className="flex flex-1 flex-col items-center bg-merk-zacht px-5 pt-[max(2.5rem,env(safe-area-inset-top))] pb-28">
      <Image
        src="/logo.png"
        alt={BEDRIJFSNAAM}
        width={640}
        height={640}
        priority
        className="h-auto w-40 sm:w-56"
      />

      {backupHerinnering && (
        <Link
          href="/instellingen"
          className="mt-5 flex w-full max-w-md items-center gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 hover:bg-amber-100"
        >
          <span aria-hidden className="text-xl">💾</span>
          <span className="flex-1">
            <strong>Tijd voor een back-up op je computer.</strong>{" "}
            {dagenSindsBackup === null ? "Je hebt nog nooit zelf een back-up gedownload." : `De laatste is ${dagenSindsBackup} dagen geleden.`}
          </span>
          <span aria-hidden>→</span>
        </Link>
      )}

      <section aria-label="Vandaag" className="mt-6 w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-sm">
        <h2 className="flex items-center justify-between bg-merk-licht px-5 py-2 text-sm font-semibold text-white">
          <span className="first-letter:uppercase">Vandaag · {dagnaam(vandaag)} {korteDatum(vandaag)}</span>
          <Link href="/agenda" className="underline-offset-4 hover:underline">Agenda →</Link>
        </h2>
        {afspraken.length === 0 ? (
          <p className="px-5 py-3 text-sm text-gray-500">
            Niets ingepland.{" "}
            <Link href={`/agenda/nieuw?datum=${vandaag}`} className="font-medium text-merk-donker underline">
              Inplannen
            </Link>
          </p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {afspraken.map((a) => (
              <AfspraakRegel key={a.id} afspraak={a} wijzigen={false} />
            ))}
          </ul>
        )}
        {Boolean(takenVandaag) && (
          <Link href="/todos" className="flex items-center justify-between border-t border-gray-100 px-5 py-2.5 text-sm font-medium text-amber-800 hover:bg-amber-50">
            <span>☑ {takenVandaag} {takenVandaag === 1 ? "taak" : "taken"} voor vandaag</span>
            <span>To do&apos;s →</span>
          </Link>
        )}
      </section>

      <nav aria-label="Hoofdmenu" className="mt-6 grid w-full max-w-md grid-cols-2 gap-4">
        {menuItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="flex aspect-square flex-col items-center justify-center gap-3 rounded-2xl bg-merk-donker text-white shadow-sm transition active:scale-95 hover:bg-merk-licht"
          >
            <span className="[&>svg]:h-10 [&>svg]:w-10">{item.icoon}</span>
            <span className="text-lg font-semibold">{item.label}</span>
          </Link>
        ))}
      </nav>

      <MenuBalk />
    </main>
  );
}
