import { BEDRIJFSNAAM, KLEUR_DONKER } from "@/lib/huisstijl";
import type { MetadataRoute } from "next";

// Het "visitekaartje" van de app voor telefoon en laptop.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: BEDRIJFSNAAM,
    short_name: BEDRIJFSNAAM,
    description: `Klanten, projecten, werkbonnen en facturen van ${BEDRIJFSNAAM}`,
    lang: "nl",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#ffffff",
    theme_color: KLEUR_DONKER,
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
