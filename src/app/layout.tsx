import { BEDRIJFSNAAM, KLEUR_DONKER } from "@/lib/huisstijl";
import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import ServiceWorker from "@/components/ServiceWorker";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: BEDRIJFSNAAM,
    template: `%s | ${BEDRIJFSNAAM}`,
  },
  description: `Klanten, projecten, werkbonnen en facturen van ${BEDRIJFSNAAM}`,
  appleWebApp: {
    capable: true,
    title: BEDRIJFSNAAM,
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  themeColor: KLEUR_DONKER,
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="nl" className={`${geistSans.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans">
        <ServiceWorker />
        {children}
      </body>
    </html>
  );
}
