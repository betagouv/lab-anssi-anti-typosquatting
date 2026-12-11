import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { litLaProvenance } from "../../scripts/provenance.ts";
import { selectionneLesDomainesLegitimes } from "../../scripts/selection.ts";
import { litLeManifeste } from "../../scripts/sources/manifeste.ts";
import {
  FICHIER_DES_SERVICES_PRIORITAIRES,
  litLesServicesPrioritaires,
  servicesPrioritaires,
} from "../../scripts/sources/services-prioritaires.ts";
import { litLaListeDeDomaines } from "../../src/noyau/liste-de-domaines.ts";
import { listeLegitime } from "./lecture.ts";

const domainesPrioritaires = (): string[] =>
  litLaListeDeDomaines(readFileSync(FICHIER_DES_SERVICES_PRIORITAIRES, "utf-8"));

describe("La liste des services prioritaires", () => {
  it("ignore les commentaires", () => {
    expect(litLesServicesPrioritaires("# commentaire\ncaf.fr\n")).toEqual([
      { nomDHote: "caf.fr", joignable: true },
    ]);
  });

  it("est déclarée dans le manifeste des sources", () => {
    const identifiants = litLeManifeste().map(({ id }) => id);
    expect(identifiants).toContain(servicesPrioritaires.id);
  });

  it("fait entrer chacun de ses domaines dans la liste légitime", () => {
    const legitimes = new Set(listeLegitime());
    const absents = domainesPrioritaires().filter((domaine) => !legitimes.has(domaine));
    expect(absents).toEqual([]);
  });

  it("apparaît dans la provenance de chacun de ses domaines", () => {
    const provenance = litLaProvenance(
      readFileSync(new URL("../../donnees/provenance-des-domaines.csv", import.meta.url), "utf-8"),
    );
    for (const domaine of domainesPrioritaires()) {
      expect(provenance.get(domaine)).toContain(servicesPrioritaires.id);
    }
  });
});

describe("La sélection des domaines légitimes", () => {
  const caf = [{ nomDHote: "caf.fr", joignable: true }];

  it("écarte une étiquette courte par défaut", () => {
    expect(selectionneLesDomainesLegitimes(caf, new Set()).domainesLegitimes).toEqual([]);
  });

  it("garde une étiquette courte quand la source le demande", () => {
    expect(selectionneLesDomainesLegitimes(caf, new Set(), true).domainesLegitimes).toEqual([
      "caf.fr",
    ]);
  });
});
