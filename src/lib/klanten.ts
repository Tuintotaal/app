// Gegevens en hulpfuncties rond klanten.

export type Klant = {
  id: string;
  klantnummer: number;
  naam: string;
  adres: string | null;
  postcode: string | null;
  plaats: string | null;
  telefoon: string | null;
  email: string | null;
  notities: string | null;
};

export const KLANT_VELDEN =
  "id, klantnummer, naam, adres, postcode, plaats, telefoon, email, notities";

// "0654268969" → "06 54268969"; andere nummers blijven zoals ze zijn.
export function toonTelefoon(telefoon: string): string {
  const cijfers = telefoon.replace(/\D/g, "");
  if (/^06\d{8}$/.test(cijfers)) return `06 ${cijfers.slice(2)}`;
  return telefoon;
}

// Link om te bellen vanaf de telefoon.
export function belLink(telefoon: string): string {
  return `tel:${telefoon.replace(/[^\d+]/g, "")}`;
}

// Volledig adres op één regel, of null als er geen adres is.
export function volledigAdres(klant: Pick<Klant, "adres" | "postcode" | "plaats">): string | null {
  const plaatsregel = [klant.postcode, klant.plaats].filter(Boolean).join(" ");
  const delen = [klant.adres, plaatsregel].filter(Boolean);
  return delen.length ? delen.join(", ") : null;
}

// Link die de route naar het adres opent in Google Maps (app of website).
export function routeLink(klant: Pick<Klant, "adres" | "postcode" | "plaats">): string | null {
  const adres = volledigAdres(klant);
  if (!adres) return null;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(adres)}`;
}

const TUSSENVOEGSELS = new Set(["van", "de", "den", "der", "het", "'t", "’t", "ten", "ter", "te", "op", "in", "von", "la", "le", "el", "al"]);
const BEDRIJF = /&|\d|(^|\s)(b\.?v\.?|v\.?o\.?f\.?|n\.?v\.?|vve|stichting|vereniging|gemeente|firma|bedrijf)(\s|$)/i;

// Achternaam voor bestandsnamen: "Piet van Dijk" → "van Dijk". De app bewaart de naam in één veld,
// dus dit is een benadering; een bedrijfsnaam blijft heel.
export function achternaam(klant: { naam: string; notities?: string | null }): string {
  const naam = klant.naam.trim().replace(/\s+/g, " ");
  if (BEDRIJF.test(naam) || /^contactpersoon:/im.test(klant.notities ?? "")) return naam;
  if (naam.includes(",")) return naam.split(",")[0].trim(); // "Dijk, Piet van"
  const woorden = naam.split(" ");
  if (TUSSENVOEGSELS.has(woorden[0].toLowerCase())) return naam; // "de Vries"
  const streepje = woorden.indexOf("-"); // "Anna Smit - de Boer"
  if (streepje > 1) return woorden.slice(streepje - 1).join(" ");
  const begin = woorden.findIndex((w) => TUSSENVOEGSELS.has(w.toLowerCase()));
  return woorden.slice(begin > 0 && begin < woorden.length - 1 ? begin : -1).join(" ");
}
