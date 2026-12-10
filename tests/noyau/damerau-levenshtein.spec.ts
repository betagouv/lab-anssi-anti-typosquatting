import { describe, expect, it } from "vitest";

import { distanceDeDamerauLevenshtein } from "../../src/noyau/damerau-levenshtein.ts";

const distanceDeReference = (gauche: string, droite: string): number => {
  const distances = Array.from({ length: gauche.length + 1 }, () =>
    new Array<number>(droite.length + 1).fill(0),
  );
  for (let i = 0; i <= gauche.length; i++) distances[i]![0] = i;
  for (let j = 0; j <= droite.length; j++) distances[0]![j] = j;
  for (let i = 1; i <= gauche.length; i++) {
    for (let j = 1; j <= droite.length; j++) {
      const cout = gauche[i - 1] === droite[j - 1] ? 0 : 1;
      distances[i]![j] = Math.min(
        distances[i - 1]![j]! + 1,
        distances[i]![j - 1]! + 1,
        distances[i - 1]![j - 1]! + cout,
      );
      const estUneInversion =
        i > 1 &&
        j > 1 &&
        gauche[i - 1] === droite[j - 2] &&
        gauche[i - 2] === droite[j - 1];
      if (estUneInversion) {
        distances[i]![j] = Math.min(
          distances[i]![j]!,
          distances[i - 2]![j - 2]! + 1,
        );
      }
    }
  }
  return distances[gauche.length]![droite.length]!;
};

const ALPHABET = "abcd-";

const chaineAleatoire = (longueurMaximale: number): string => {
  const longueur = Math.floor(Math.random() * (longueurMaximale + 1));
  return Array.from(
    { length: longueur },
    () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)]!,
  ).join("");
};

const paires: [string, string][] = Array.from({ length: 500 }, () => [
  chaineAleatoire(12),
  chaineAleatoire(12),
]);

describe("La distance de Damerau-Levenshtein", () => {
  it("vaut zéro pour deux chaînes identiques", () => {
    expect(distanceDeDamerauLevenshtein("impots.fr", "impots.fr")).toBe(0);
  });

  it("vaut la longueur de l'autre chaîne face à une chaîne vide", () => {
    expect(distanceDeDamerauLevenshtein("", "belley.fr")).toBe(9);
    expect(distanceDeDamerauLevenshtein("belley.fr", "")).toBe(9);
  });

  it("compte une substitution, une insertion et une suppression", () => {
    expect(distanceDeDamerauLevenshtein("belley.fr", "bellry.fr")).toBe(1);
    expect(distanceDeDamerauLevenshtein("belley.fr", "bellley.fr")).toBe(1);
    expect(distanceDeDamerauLevenshtein("belley.fr", "belle.fr")).toBe(1);
  });

  it("compte l'inversion de deux lettres voisines comme un seul écart", () => {
    expect(distanceDeDamerauLevenshtein("impots", "imptos")).toBe(1);
    expect(distanceDeDamerauLevenshtein("service-public.fr", "service-pubilc.fr")).toBe(1);
  });

  it("est symétrique", () => {
    for (const [gauche, droite] of paires) {
      expect(distanceDeDamerauLevenshtein(gauche, droite)).toBe(
        distanceDeDamerauLevenshtein(droite, gauche),
      );
    }
  });

  it("donne le même résultat que l'implémentation de référence", () => {
    for (const [gauche, droite] of paires) {
      expect(distanceDeDamerauLevenshtein(gauche, droite)).toBe(
        distanceDeReference(gauche, droite),
      );
    }
  });

  describe("avec une borne", () => {
    it("reste exacte tant que la distance ne dépasse pas la borne", () => {
      for (const [gauche, droite] of paires) {
        const exacte = distanceDeReference(gauche, droite);
        for (const borne of [0, 1, 2, 3, 5]) {
          const bornee = distanceDeDamerauLevenshtein(gauche, droite, borne);
          if (exacte <= borne) expect(bornee).toBe(exacte);
          else expect(bornee).toBeGreaterThan(borne);
        }
      }
    });

    it("écarte immédiatement un écart de longueur trop grand", () => {
      expect(distanceDeDamerauLevenshtein("a", "abcdefghij", 2)).toBeGreaterThan(2);
    });
  });
});
