import type { FactuurRegel, FactuurTotalen } from "@/lib/facturen";
import { toonAantal, toonBedrag } from "@/lib/geld";

// Factuurregels per blok, met subtotalen, btw per tarief en totaal (scherm, niet de PDF).
export default function FactuurTabel({ regels, totalen }: { regels: FactuurRegel[]; totalen: FactuurTotalen }) {
  const blokken: { naam: string | null; regels: FactuurRegel[] }[] = [];
  for (const r of regels) {
    const laatste = blokken.at(-1);
    if (laatste && laatste.naam === r.blok) laatste.regels.push(r);
    else blokken.push({ naam: r.blok, regels: [r] });
  }

  return (
    <div className="flex flex-col gap-4 text-sm">
      {blokken.map((b, i) => (
        <div key={`${b.naam}-${i}`}>
          {b.naam && <h3 className="mb-1 rounded bg-merk-zacht px-2 py-1 font-semibold text-merk-donker">{b.naam}</h3>}
          <ul className="divide-y divide-gray-100">
            {b.regels.map((r) => (
              <li key={r.key} className="flex items-start gap-3 py-1.5">
                <span className="min-w-0 flex-1">
                  <span className="block">{r.omschrijving}</span>
                  <span className="block text-xs text-gray-500">
                    {r.aantal !== 1000 || r.eenheid ? `${toonAantal(r.aantal)} ${r.eenheid ?? ""} × ${toonBedrag(r.prijs)} · ` : ""}
                    btw {r.btw}%
                  </span>
                </span>
                <span className="shrink-0 font-medium">{toonBedrag(totalen.regel.get(r.key) ?? 0)}</span>
              </li>
            ))}
          </ul>
          {blokken.length > 1 && (
            <p className="flex justify-between border-t border-gray-200 pt-1 text-gray-600">
              <span>Subtotaal {b.naam ?? ""}</span>
              <span className="font-medium">{toonBedrag(b.regels.reduce((s, r) => s + (totalen.regel.get(r.key) ?? 0), 0))}</span>
            </p>
          )}
        </div>
      ))}

      <dl className="grid grid-cols-[1fr_auto] gap-y-1 border-t-2 border-gray-200 pt-2">
        <dt className="font-medium">Totaal excl. btw</dt>
        <dd className="text-right font-medium">{toonBedrag(totalen.excl)}</dd>
        {totalen.btw.map((b) => (
          <div key={b.tarief} className="contents text-gray-600">
            <dt>{b.tarief}% btw over {toonBedrag(b.grondslag)}</dt>
            <dd className="text-right">{toonBedrag(b.btw)}</dd>
          </div>
        ))}
        <dt className="text-base font-semibold text-merk-donker">Totaal incl. btw</dt>
        <dd className="text-right text-base font-semibold text-merk-donker">{toonBedrag(totalen.incl)}</dd>
      </dl>
    </div>
  );
}
