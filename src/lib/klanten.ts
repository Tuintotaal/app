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
