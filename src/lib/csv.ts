// CSV voor Excel (Nederlands): ; als scheidingsteken en een komma in getallen.

export type CsvRij = Record<string, unknown>;

export function naarCsv(rijen: CsvRij[], vasteKolommen?: string[]): string {
  const kolommen = vasteKolommen ?? [...new Set(rijen.flatMap((r) => Object.keys(r)))];
  if (kolommen.length === 0) return "";
  const cel = (waarde: unknown): string => {
    let tekst: string;
    if (waarde === null || waarde === undefined) tekst = "";
    else if (typeof waarde === "number") tekst = String(waarde).replace(".", ",");
    else if (typeof waarde === "boolean") tekst = waarde ? "ja" : "nee";
    else if (typeof waarde === "object") tekst = JSON.stringify(waarde);
    else tekst = String(waarde);
    return /[";\n\r]/.test(tekst) ? `"${tekst.replace(/"/g, '""')}"` : tekst;
  };
  const regels = [kolommen.join(";"), ...rijen.map((r) => kolommen.map((k) => cel(r[k])).join(";"))];
  return "\uFEFF" + regels.join("\r\n"); // BOM: Excel herkent dan de é, ë, € enz.
}
