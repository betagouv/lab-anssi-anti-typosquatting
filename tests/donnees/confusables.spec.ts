import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import {
  filtreLesConfusablesDesNomsDeDomaine,
  formateLaTable,
  litLesConfusables,
  versionDesConfusables,
} from "../../scripts/confusables.ts";

const contenuDu = (chemin: string): string =>
  readFileSync(new URL(`../../${chemin}`, import.meta.url), "utf-8");

describe("La lecture des confusables Unicode", () => {
  it("lit le caractère et sa forme ramenée en ignorant les commentaires", () => {
    const contenu = "# Version: 18.0.0\n0430 ;\t0061 ;\tMA\t# ( а → a )\n\n006D ;\t0072 006E ;\tMA\t# ( m → rn )\n";
    expect(litLesConfusables(contenu)).toEqual([
      { caractere: "а", ramene: "a" },
      { caractere: "m", ramene: "rn" },
    ]);
    expect(versionDesConfusables(contenu)).toBe("18.0.0");
  });
});

describe("Le filtre des confusables", () => {
  const filtre = (caractere: string, ramene: string) =>
    filtreLesConfusablesDesNomsDeDomaine([{ caractere, ramene }]);

  it("garde un caractère admis dans un nom de domaine qui se ramène à l'ASCII", () => {
    expect(filtre("а", "a")).toEqual([{ caractere: "а", ramene: "a" }]);
  });

  it("met la forme ramenée en minuscules", () => {
    expect(filtre("ο", "O")).toEqual([{ caractere: "ο", ramene: "o" }]);
  });

  it("écarte les caractères ASCII, laissés aux règles écrites à la main", () => {
    expect(filtre("m", "rn")).toEqual([]);
    expect(filtre("0", "O")).toEqual([]);
  });

  it("écarte un caractère que le navigateur convertit avant la navigation", () => {
    expect(filtre("ａ", "a")).toEqual([]);
  });

  it("écarte une forme ramenée qui n'est pas en ASCII", () => {
    expect(filtre("к", "ĸ")).toEqual([]);
  });
});

describe("La table des confusables embarquée", () => {
  it("correspond au snapshot Unicode versionné", () => {
    const snapshot = contenuDu("donnees/snapshots/unicode-confusables.txt");
    const attendue = formateLaTable(
      filtreLesConfusablesDesNomsDeDomaine(litLesConfusables(snapshot)),
      versionDesConfusables(snapshot),
    );
    expect(contenuDu("src/noyau/confusables-unicode.ts")).toBe(attendue);
  });
});
