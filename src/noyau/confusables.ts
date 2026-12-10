import punycode from "punycode.js";

import { CONFUSABLES_UNICODE } from "./confusables-unicode.ts";

const RESSEMBLANCES_EN_MINUSCULES_ABSENTES_D_UNICODE: ReadonlyMap<string, string> =
  new Map(
    Object.entries({
      ᴀ: "a", ь: "b", β: "b", ᴅ: "d", ё: "e", ε: "e", ї: "i", κ: "k", к: "k",
      м: "m", ᴍ: "m", п: "n", η: "n", ө: "o", т: "t", τ: "t", χ: "x",
    }),
  );

const CHIFFRES_CONFUSABLES: ReadonlyMap<string, string> = new Map(
  Object.entries({ "0": "o", "1": "l", "5": "s" }),
);

const caractereRamene = (caractere: string): string =>
  CONFUSABLES_UNICODE.get(caractere) ??
  RESSEMBLANCES_EN_MINUSCULES_ABSENTES_D_UNICODE.get(caractere) ??
  CHIFFRES_CONFUSABLES.get(caractere) ??
  caractere;

const GROUPES_CONFUSABLES: readonly [RegExp, string][] = [
  [/rn/g, "m"],
  [/vv/g, "w"],
];

const enUnicode = (etiquette: string): string => {
  if (!etiquette.startsWith("xn--")) return etiquette;
  try {
    return punycode.toUnicode(etiquette);
  } catch {
    return etiquette;
  }
};

export const squelette = (etiquette: string): string => {
  const caracteresRamenes = [...enUnicode(etiquette).normalize("NFC")]
    .map(caractereRamene)
    .join("");

  return GROUPES_CONFUSABLES.reduce(
    (texte, [motif, remplacant]) => texte.replace(motif, remplacant),
    caracteresRamenes,
  );
};

export const estUnLabelInternationalise = (etiquette: string): boolean =>
  etiquette.startsWith("xn--");
