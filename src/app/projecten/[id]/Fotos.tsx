"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { maakSupabaseClient } from "@/lib/supabase/client";
import { fotoVerwijderen } from "../acties";

export type Foto = { id: string; url: string | null };

const MAX_AFMETING = 1600; // pixels, langste zijde
const KWALITEIT = 0.8;

// Maakt een foto kleiner (en draait hem goed) voordat hij wordt opgeslagen.
async function verklein(bestand: File): Promise<Blob> {
  const beeld = await createImageBitmap(bestand, { imageOrientation: "from-image" });
  const schaal = Math.min(1, MAX_AFMETING / Math.max(beeld.width, beeld.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(beeld.width * schaal);
  canvas.height = Math.round(beeld.height * schaal);
  canvas.getContext("2d")!.drawImage(beeld, 0, 0, canvas.width, canvas.height);
  beeld.close();

  return new Promise((klaar, mislukt) =>
    canvas.toBlob(
      (blob) => (blob ? klaar(blob) : mislukt(new Error("Foto kon niet worden verwerkt"))),
      "image/jpeg",
      KWALITEIT,
    ),
  );
}

export default function Fotos({
  projectId,
  fotos,
  magVerwijderen,
}: {
  projectId: string;
  fotos: Foto[];
  magVerwijderen: boolean;
}) {
  const router = useRouter();
  const invoer = useRef<HTMLInputElement>(null);
  const [bezig, setBezig] = useState<string | null>(null);
  const [fout, setFout] = useState<string | null>(null);
  const [groot, setGroot] = useState<Foto | null>(null);
  const [, startTransition] = useTransition();

  async function uploaden(bestanden: FileList | null) {
    if (!bestanden?.length) return;
    setFout(null);
    const supabase = maakSupabaseClient();
    let mislukt = 0;

    for (const [i, bestand] of Array.from(bestanden).entries()) {
      setBezig(`Foto ${i + 1} van ${bestanden.length} opslaan…`);
      try {
        const blob = await verklein(bestand);
        const pad = `${projectId}/${crypto.randomUUID()}.jpg`;
        const { error: opslagFout } = await supabase.storage
          .from("projectfotos")
          .upload(pad, blob, { contentType: "image/jpeg" });
        if (opslagFout) throw opslagFout;
        const { error } = await supabase.from("projectfotos").insert({ project_id: projectId, pad });
        if (error) {
          await supabase.storage.from("projectfotos").remove([pad]);
          throw error;
        }
      } catch {
        mislukt++;
      }
    }

    setBezig(null);
    if (invoer.current) invoer.current.value = "";
    if (mislukt) {
      setFout(
        mislukt === 1
          ? "Eén foto kon niet worden opgeslagen. Controleer je internetverbinding en probeer het opnieuw."
          : `${mislukt} foto's konden niet worden opgeslagen. Controleer je internetverbinding en probeer het opnieuw.`,
      );
    }
    router.refresh();
  }

  function verwijder(foto: Foto) {
    if (!window.confirm("Weet je zeker dat je deze foto wilt verwijderen?")) return;
    startTransition(async () => {
      const resultaat = await fotoVerwijderen(foto.id);
      if (resultaat.fout) setFout(resultaat.fout);
      else setGroot(null);
    });
  }

  return (
    <div>
      <input
        ref={invoer}
        type="file"
        accept="image/*"
        multiple
        className="sr-only"
        id="foto-kiezen"
        onChange={(e) => uploaden(e.target.files)}
        disabled={bezig !== null}
      />
      <label
        htmlFor="foto-kiezen"
        className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-merk-donker py-3 font-semibold text-white hover:bg-merk-licht ${
          bezig ? "pointer-events-none opacity-60" : ""
        }`}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
          <circle cx="12" cy="13" r="3.5" />
        </svg>
        {bezig ?? "Foto maken of kiezen"}
      </label>

      {fout && (
        <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {fout}
        </p>
      )}

      {fotos.length === 0 ? (
        <p className="mt-3 text-sm text-gray-500">Nog geen foto&apos;s.</p>
      ) : (
        <ul className="mt-3 grid grid-cols-3 gap-2">
          {fotos.map((foto) => (
            <li key={foto.id}>
              <button
                type="button"
                onClick={() => setGroot(foto)}
                className="block aspect-square w-full overflow-hidden rounded-lg bg-gray-100"
                aria-label="Foto groot bekijken"
              >
                {foto.url && (
                  // eslint-disable-next-line @next/next/no-img-element -- privé, tijdelijke link
                  <img src={foto.url} alt="" loading="lazy" className="h-full w-full object-cover" />
                )}
              </button>
            </li>
          ))}
        </ul>
      )}

      {groot && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Foto"
          className="fixed inset-0 z-50 flex flex-col bg-black/95"
          onClick={() => setGroot(null)}
        >
          <div className="flex justify-between gap-2 p-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
            {magVerwijderen ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  verwijder(groot);
                }}
                className="rounded-lg bg-white/10 px-4 py-2 text-sm font-semibold text-red-300"
              >
                Verwijderen
              </button>
            ) : (
              <span />
            )}
            <button
              type="button"
              onClick={() => setGroot(null)}
              className="rounded-lg bg-white/10 px-4 py-2 text-sm font-semibold text-white"
            >
              Sluiten
            </button>
          </div>
          <div className="flex min-h-0 flex-1 items-center justify-center p-3">
            {groot.url && (
              // eslint-disable-next-line @next/next/no-img-element -- privé, tijdelijke link
              <img src={groot.url} alt="" className="max-h-full max-w-full object-contain" />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
