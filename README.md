# lab-anssi-anti-typosquatting

Extension navigateur qui avertit l'usager lorsqu'il navigue sur un domaine imitant
celui d'un service public français — commune, collectivité, service de l'État.

Firefox et Chrome, Manifest V3. Toute la détection est locale : aucune donnée de
navigation ne quitte le navigateur, aucune requête réseau n'est émise.

## Démarrer

```bash
npm ci
npm run dev           # Chrome
npm run dev:firefox   # Firefox
```

Le navigateur s'ouvre avec l'extension chargée et se recharge à chaque modification.

Pour charger l'extension à la main : `npm run build:all`, puis
`about:debugging#/runtime/this-firefox` → « Charger un module temporaire » →
`dist/firefox/manifest.json`, ou `chrome://extensions` → mode développeur →
« Charger l'extension non empaquetée » → `dist/chrome/`.

## Commandes

| Commande | Effet |
|---|---|
| `npm run dev` / `dev:firefox` | Navigateur de développement, rechargement automatique |
| `npm run build` / `build:firefox` / `build:all` | Empaquetage dans `dist/<navigateur>/` |
| `npm test` | Tests, échantillon de 3 000 domaines pour la liste légitime |
| `npm run test:complet` | Tests, liste légitime entière — ce que lance la CI |
| `npm run typecheck` / `lint` | TypeScript strict, ESLint typé |
| `npm run genere:domaines` | Régénère la liste légitime |
| `npm run genere:confusables` | Régénère la table des homoglyphes Unicode |
| `npm run lint:ext` | `web-ext lint` sur le paquet Firefox |

## Comment ça marche

`webNavigation.onBeforeNavigate` donne l'URL avant chargement. Le domaine est ramené à
son domaine enregistrable — `www.belley.fr` et `mairie.belley.fr` deviennent `belley.fr` —
puis comparé à une liste de domaines publics embarquée dans le paquet.

Un index inversé de bigrammes ramène les 27 634 comparaisons à environ 252 candidats
avant tout calcul de distance. Compter : 250 ms pour construire l'index une fois par
vie du service worker, puis 1 à 2 ms par navigation.

Le verdict n'est pas un score mais une **classe de mutation**, chacune décidant du
blocage ou du simple avertissement :

| Classe | Exemple | Effet |
|---|---|---|
| Sous-domaine trompeur | `impots.gouv.fr.secure-login.com` | Blocage |
| Homoglyphe | `аmeli.fr` (cyrillique), `impots.g0uv.fr`, `arneli.fr` | Blocage |
| Permutation de TLD | `impots.xyz`, `belley.xyz` | Blocage |
| Permutation de TLD entre extensions de confiance | `belley.com` | Avertissement |
| Permutation de TLD, suffixe collé dans le nom | `ameli-fr.com` | Blocage hors des extensions de confiance |
| Combosquat : mot d'hameçonnage, « gouv » ou « fr » dans le nom | `mairie-belley-officiel.xyz`, `ameli-gouv.com` | Blocage hors des extensions de confiance |
| Manipulation de séparateurs | `agglosaintnazaire.fr` | Avertissement |
| Distance d'édition, homoglyphes ramenés (une inversion de deux lettres compte pour un écart) | `service-publlic.fr`, `service-pubilc.fr`, `servlce-pub1ic.fr` | Avertissement |
| Distance d'édition sur un service prioritaire au nom court | `imp0t.fr`, `imp0t-gouv.com`, `caf-paiement.com` | Avertissement, blocage avec indice hors des extensions de confiance |

Les services de `src/donnees/services-prioritaires.txt` sont protégés même sous 8
caractères, avec un écart toléré qui dépend de la longueur de leur nom et de la
présence d'un indice (mot d'hameçonnage, « gouv » ou « fr » dans le nom, extension à
risque) :

| Nom du service | Sans indice | Avec indice |
|---|---|---|
| 6 lettres et plus (`impots`, `urssaf`) | 1 écart | 1 écart |
| 5 lettres (`ameli`, `antai`) | rien | 1 écart |
| 4 lettres et moins (`caf`, `ants`) | rien | homoglyphes seuls |

Ainsi `cat.fr`, `amelie.fr` ou `car-paiement.com` ne sont pas signalés.

Un **blocage** interrompt la navigation avant toute redirection : l'onglet revient à la
page précédente, un badge est posé et la popup de l'extension s'ouvre sur le domaine
bloqué, avec un bouton « Visiter quand même ». Un **avertissement** pose seulement le
badge. Le comportement historique,
où un blocage remplace la page par un interstitiel, reste disponible : passer
`MODE_D_ALERTE` à `"page"` dans `src/arriere-plan/configuration.ts`.

L'icône de l'extension reflète l'état de l'onglet, avec les couleurs système du DSFR :
fond vert (`#18753C`) pour un site de la liste (« Site reconnu »), gris (`#666666`) pour
un site hors de la liste qui n'en imite aucun (« Pas d'information sur ce site »),
orange (`#B34000`) pour un avertissement, rouge (`#CE0500`) avec un badge « ! » pour un
blocage. Les pages qui ne sont pas du web gardent l'icône bleue d'origine. L'état est
calculé avant le chargement puis appliqué une fois la navigation engagée, en gardant le
plus préoccupant des deux : un domaine suspect qui redirige vers un autre site garde son
icône orange, et un site de la liste qui redirige vers un site inconnu passe au gris. Les
sources sont `ressources/icone-{sain,inconnu,suspicion,alerte}.svg`, converties en PNG avec
`inkscape ressources/icone-<etat>.svg --export-type=png -w <taille> -h <taille>
--export-filename=public/icone/<etat>/<taille>.png`.

Un clic sur l'icône ouvre la popup de l'onglet courant : une alerte (succès, neutre,
avertissement ou erreur) résume le verdict des règles, et un accordéon « Détail de
l'analyse » donne toutes les informations, y compris le résultat d'un modèle d'essai.
Après une navigation interrompue, un bouton « Naviguer quand même » est proposé sous
l'alerte. Ces composants imitent le DSFR en CSS, sans embarquer sa bibliothèque ;
l'alerte neutre, que le DSFR ne propose pas, reprend sa forme en gris. Le modèle a été entraîné sur les 27 634 domaines de la liste et des
exemples synthétiques ; son score est exploratoire. Les règles seules continuent de
déclencher les blocages et avertissements. Le calcul est local et le modèle est chargé
uniquement à l'ouverture de la fenêtre.

Les homoglyphes sont ramenés à leur forme latine par les [confusables Unicode][uts39]
(UTS #39, version 18.0.0). Le fichier [`confusables.txt`][confusables-18] est versionné tel quel dans
`donnees/snapshots/unicode-confusables.txt` (SHA-256 `6ed3ee967c9dfdf6677d563c9985182fbc50a2efb7d6059cd57b2e2ce18f5b92`) ; `npm run genere:confusables` en tire `src/noyau/confusables-unicode.ts`,
qui ne garde que les 1 792 caractères ramenés à des lettres ou chiffres ASCII. Le filtre
ne dépend que du snapshot, pas de la version de Node ou d'Unicode de la machine qui génère. Quelques lettres qu'Unicode rattache à une lettre latine rare (`к`,
`т`, `м`, `ε`…) et les confusions entre caractères ASCII (`0`/`o`, `rn`/`m`) sont
ajoutées à la main dans `src/noyau/confusables.ts`. Pour passer à une nouvelle version
d'Unicode, remplacer le snapshot par le fichier du dossier de cette version dans
[unicode-org/unicodetools][unicodetools-security] et relancer la commande ; un test vérifie que la table
correspond au snapshot.

Trois invariants : un domaine de la liste légitime n'est jamais signalé, un domaine
explicitement exclu non plus, et le domaine désigné comme imité appartient toujours à la
liste.

Depuis la popup ou l'interstitiel, « Visiter quand même » enregistre une exception de 24 heures dans
`browser.storage.local` avant de poursuivre la navigation.

## Les données

L'entraînement, l'export du modèle d'essai et sa vérification sont décrits dans [le README du classifieur](classifieur/README.md). Le modèle embarqué et la liste légitime versionnée sont vérifiés ensemble en CI.

`src/donnees/domaines-legitimes.txt` est **généré**, pas édité à la main :

```bash
npm run genere:domaines
```

Le script part de quatre sources, déclarées avec leur licence dans `donnees/sources.json` :

- le fichier `urls.txt` du dépôt [`dinum/noms-de-domaine-organismes-secteur-public`][adullact],
  qui ne liste que des domaines répondant en HTTP 200. La forge bloque les scripts : le
  fichier est téléchargé à la main et versionné dans `donnees/snapshots/` ;
- la colonne `site_internet` du jeu [présence numérique des territoires][dpnt] de l'ANCT,
  téléchargée à chaque génération ;
- le [top 50 des marques les plus visitées en France][mediametrie] (Médiamétrie//NetRatings,
  juillet 2026), dont le domaine principal de chaque marque est saisi à la main dans
  `donnees/sources/mediametrie-2026-07.csv` ;
- les services publics les plus imités par l'hameçonnage, saisis à la main dans
  `src/donnees/services-prioritaires.txt`. Leur nom est gardé même sous 4 caractères
  (`caf.fr`), seuil qui écarte les autres sources.

Il normalise les noms en domaine enregistrable, écarte les suffixes privés de la Public
Suffix List et les plateformes listées dans `src/donnees/domaines-exclus.txt`. Résultat :
27 634 domaines, 149 Ko compressés. Les plateformes de la liste d'exclusion écartent aussi
des marques du classement (Google, Facebook, YouTube, Instagram, LinkedIn, X).

`src/donnees/domaines-exclus.txt` est en revanche **maintenu à la main**. Il écarte les
plateformes d'hébergement où de nombreuses communes publient : `free.fr` servait 431
hôtes du jeu de données, `e-monsite.com` 239, `jimdo.com` 220. Les garder produisait des
faux positifs de masse.

La CI vérifie que la liste versionnée est identique à celle que produit le script.

[adullact]: https://gitlab.adullact.net/dinum/noms-de-domaine-organismes-secteur-public
[dpnt]: https://www.data.gouv.fr/datasets/donnees-de-la-presence-numerique-des-territoires
[mediametrie]: https://www.mediametrie.fr/system/files/2026-08/C1-O-COM%202026%2008%2025%20CP%20Audience%20Internet%20Global%20Juillet%202026.pdf

## Ce que l'extension ne sait pas faire

Les chiffres ci-dessous sont mesurés en évaluant chacun des 27 634 domaines de la liste
**comme s'il en était absent** — c'est-à-dire la situation d'un site public légitime que
la liste ne couvre pas encore.

- **0,004 % sont bloqués à tort.** Un seul cas subsiste : `mornas.fr` face à `momas.fr`
  via la confusion `rn` / `m`.
- **8,2 % reçoivent un avertissement à tort.** Essentiellement des communes voisines aux
  noms proches, ou un même organisme possédant plusieurs graphies de son domaine. C'est
  la raison pour laquelle ces classes n'interrompent pas la navigation.
- **La liste ne couvre pas tout le secteur public.** Elle ne contient que les domaines
  répondant en HTTP 200 dans le fichier de l'ADULLACT et les sites déclarés par les
  collectivités dans le jeu de l'ANCT, dont la joignabilité n'est pas testée. Un site légitime absent peut
  donc être signalé, d'où le lien de signalement sur l'interstitiel.
- **Les fautes de frappe sur les noms courts passent au travers.** La classe distance
  d'édition exige une étiquette d'au moins 8 caractères, sauf pour les services
  prioritaires : `bellry.fr` n'est pas détecté, ni `amelii.fr` sans indice. Abaisser ce
  seuil à 6 ferait passer les avertissements à tort de 8,2 % à 11,5 %.

## Licence

Apache-2.0. La police Marianne est distribuée avec le [DSFR][dsfr] sous licence Etalab 2.0.
Les confusables Unicode sont distribués sous la licence Unicode (Unicode License v3).

[dsfr]: https://github.com/GouvernementFR/dsfr
[uts39]: https://www.unicode.org/reports/tr39/
[confusables-18]: https://www.unicode.org/Public/18.0.0/security/confusables.txt
[unicodetools-security]: https://github.com/unicode-org/unicodetools/tree/main/unicodetools/data/security
