// Gegevens en hulpfuncties rond projecten.

export type ProjectSoort = "onderhoud" | "aanleg";
export type ProjectStatus = "lopend" | "afgerond";

export type Project = {
  id: string;
  projectnummer: string;
  klant_id: string;
  naam: string;
  soort: ProjectSoort;
  adres: string | null;
  postcode: string | null;
  plaats: string | null;
  status: ProjectStatus;
  startdatum: string | null;
  favoriet: boolean;
  notities: string | null;
};

export type ProjectMetKlant = Project & {
  klant: { id: string; naam: string; klantnummer: number } | null;
};

export const PROJECT_VELDEN =
  "id, projectnummer, klant_id, naam, soort, adres, postcode, plaats, status, startdatum, favoriet, notities";

export const PROJECT_MET_KLANT = `${PROJECT_VELDEN}, klant:klanten(id, naam, klantnummer)`;

export const SOORT_LABEL: Record<ProjectSoort, string> = {
  onderhoud: "Onderhoud",
  aanleg: "Aanleg",
};

export const STATUS_LABEL: Record<ProjectStatus, string> = {
  lopend: "Lopend",
  afgerond: "Afgerond",
};
