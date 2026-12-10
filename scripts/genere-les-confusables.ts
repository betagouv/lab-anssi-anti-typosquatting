import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  filtreLesConfusablesDesNomsDeDomaine,
  formateLaTable,
  litLesConfusables,
  versionDesConfusables,
} from "./confusables.ts";

const racine = join(dirname(fileURLToPath(import.meta.url)), "..");
const fichierSource = join(racine, "donnees", "snapshots", "unicode-confusables.txt");
const fichierGenere = join(racine, "src", "noyau", "confusables-unicode.ts");

const contenu = readFileSync(fichierSource, "utf-8");
const confusables = litLesConfusables(contenu);
const retenus = filtreLesConfusablesDesNomsDeDomaine(confusables);

writeFileSync(fichierGenere, formateLaTable(retenus, versionDesConfusables(contenu)));

console.log(`${String(retenus.length)} confusables retenus sur ${String(confusables.length)}.`);
console.log(`Écrit : ${fichierGenere}`);
