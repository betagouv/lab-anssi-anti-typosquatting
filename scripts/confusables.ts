import punycode from "punycode.js";

export interface Confusable {
  readonly caractere: string;
  readonly ramene: string;
}

const ETIQUETTE_TEMOIN = (caractere: string): string => `x${caractere}x`;
const CIBLE_ASCII = /^[a-z0-9]+$/;

const caractereDesPointsDeCode = (pointsDeCode: string): string =>
  String.fromCodePoint(
    ...pointsDeCode.trim().split(/\s+/).map((pointDeCode) => parseInt(pointDeCode, 16)),
  );

export const litLesConfusables = (contenu: string): Confusable[] =>
  contenu.split(/\r?\n/).flatMap((ligne) => {
    const donnees = ligne.split("#")[0]!.trim();
    if (donnees.length === 0) return [];
    const [source, cible] = donnees.split(";");
    if (source === undefined || cible === undefined) {
      throw new Error(`Ligne de confusables mal formée : ${ligne}`);
    }
    return [{ caractere: caractereDesPointsDeCode(source), ramene: caractereDesPointsDeCode(cible) }];
  });

const POINT_DE_CODE_ASCII_MAXIMAL = 0x7f;

const estAscii = (texte: string): boolean =>
  [...texte].every((caractere) => caractere.codePointAt(0)! <= POINT_DE_CODE_ASCII_MAXIMAL);

export const resteTelQuelDansUnNomDeDomaine = (caractere: string): boolean => {
  const etiquette = ETIQUETTE_TEMOIN(caractere);
  try {
    const [etiquetteEncodee] = new URL(`https://${etiquette}.fr`).hostname.split(".");
    return punycode.toUnicode(etiquetteEncodee ?? "") === etiquette;
  } catch {
    return false;
  }
};

export const filtreLesConfusablesDesNomsDeDomaine = (
  confusables: readonly Confusable[],
): Confusable[] =>
  confusables
    .map(({ caractere, ramene }) => ({ caractere, ramene: ramene.toLowerCase() }))
    .filter(
      ({ caractere, ramene }) =>
        !estAscii(caractere) &&
        CIBLE_ASCII.test(ramene) &&
        resteTelQuelDansUnNomDeDomaine(caractere),
    )
    .sort((gauche, droite) => gauche.caractere.codePointAt(0)! - droite.caractere.codePointAt(0)!);

const enSequenceDEchappement = (texte: string): string =>
  [...texte].map((caractere) => `\\u{${caractere.codePointAt(0)!.toString(16).toUpperCase()}}`).join("");

export const formateLaTable = (confusables: readonly Confusable[], version: string): string =>
  [
    `export const VERSION_DES_CONFUSABLES_UNICODE = "${version}";`,
    "",
    "export const CONFUSABLES_UNICODE: ReadonlyMap<string, string> = new Map([",
    ...confusables.map(
      ({ caractere, ramene }) => `  ["${enSequenceDEchappement(caractere)}", "${ramene}"],`,
    ),
    "]);",
    "",
  ].join("\n");

export const versionDesConfusables = (contenu: string): string => {
  const version = /^# Version: (\S+)/m.exec(contenu)?.[1];
  if (version === undefined) throw new Error("Version absente du fichier des confusables.");
  return version;
};
