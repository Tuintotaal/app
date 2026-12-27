"use client";

import PdfKnoppen, { logoBreedUrl } from "@/components/PdfKnoppen";
import type { FactuurPdfGegevens } from "./FactuurPdf";

export default function FactuurPdfKnoppen({ gegevens, bestandsnaam }: { gegevens: Omit<FactuurPdfGegevens, "logoUrl">; bestandsnaam: string }) {
  return (
    <PdfKnoppen
      bestandsnaam={bestandsnaam}
      maakPdf={async () => {
        const [{ pdf }, { default: FactuurPdf }] = await Promise.all([import("@react-pdf/renderer"), import("./FactuurPdf")]);
        return pdf(<FactuurPdf gegevens={{ ...gegevens, logoUrl: logoBreedUrl() }} />).toBlob();
      }}
    />
  );
}
