import Link from "next/link";

// Drie knoppen om iets op de werkbon te zetten.
export default function ToevoegKnoppen({ projectId }: { projectId: string }) {
  const knop =
    "flex flex-col items-center justify-center gap-1 rounded-xl bg-merk-donker py-3 text-sm font-semibold text-white hover:bg-merk-licht";
  return (
    <div className="grid grid-cols-3 gap-2">
      <Link href={`/projecten/${projectId}/werkbon/nieuw?soort=werkuren`} className={knop}>
        <span aria-hidden className="text-lg">🕒</span>+ Uren
      </Link>
      <Link href={`/projecten/${projectId}/werkbon/nieuw?soort=artikel`} className={knop}>
        <span aria-hidden className="text-lg">📦</span>+ Artikel
      </Link>
      <Link href={`/projecten/${projectId}/werkbon/nieuw?soort=materieel`} className={knop}>
        <span aria-hidden className="text-lg">🚜</span>+ Materieel
      </Link>
    </div>
  );
}
