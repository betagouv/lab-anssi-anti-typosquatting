import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { litLaListeDeDomaines } from "../../src/noyau/liste-de-domaines.ts";
import type { NomDHoteCandidat, Source } from "./types.ts";

export const FICHIER_DES_SERVICES_PRIORITAIRES = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
  "src",
  "donnees",
  "services-prioritaires.txt",
);

const DOMAINE_SAISI_SANS_TEST_DE_JOIGNABILITE = true;

export const litLesServicesPrioritaires = (contenu: string): NomDHoteCandidat[] =>
  litLaListeDeDomaines(contenu).map((domaine) => ({
    nomDHote: domaine,
    joignable: DOMAINE_SAISI_SANS_TEST_DE_JOIGNABILITE,
  }));

export const servicesPrioritaires: Source = {
  id: "services-prioritaires",
  retientLesEtiquettesCourtes: true,
  litLesNomsDHote: () =>
    Promise.resolve(
      litLesServicesPrioritaires(readFileSync(FICHIER_DES_SERVICES_PRIORITAIRES, "utf-8")),
    ),
};
