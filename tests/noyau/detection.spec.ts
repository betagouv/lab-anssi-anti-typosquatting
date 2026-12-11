import { describe, expect, it } from "vitest";

import { analyseLUrl } from "../../src/noyau/detection.ts";
import { construisLIndexDeRecherche } from "../../src/noyau/index-de-recherche.ts";

const SANS_EXCLUSION = new Set<string>();

const analyse = (
  domainesLegitimes: string[],
  url: string,
  domainesExclus = SANS_EXCLUSION,
) => analyseLUrl(construisLIndexDeRecherche(domainesLegitimes), domainesExclus, url);

describe("L'analyse d'une URL", () => {
  it("ne signale rien quand le domaine visité est lui-même légitime", () => {
    expect(analyse(["belley.fr"], "https://www.belley.fr/mairie")).toBeNull();
  });

  it("ne signale rien pour un domaine sans rapport", () => {
    expect(analyse(["belley.fr"], "https://lemonde.fr/")).toBeNull();
  });

  it("ne signale rien pour une URL invalide", () => {
    expect(analyse(["belley.fr"], "pas une url")).toBeNull();
  });

  it("ne signale rien hors des schémas web", () => {
    expect(analyse(["belley.fr"], "about:blank")).toBeNull();
    expect(analyse(["belley.fr"], "file:///tmp/bellley.fr")).toBeNull();
  });

  it("ne signale rien sous un suffixe privé", () => {
    expect(analyse(["belley.fr"], "https://belley.wixsite.com/site")).toBeNull();
  });

  it("ne signale rien pour un domaine explicitement exclu", () => {
    const exclus = new Set(["belley-officiel.xyz"]);
    expect(
      analyse(["belley.fr"], "https://belley-officiel.xyz/", exclus),
    ).toBeNull();
  });

  it("ramène le domaine visité à son domaine enregistrable", () => {
    expect(analyse(["belley.fr"], "https://mairie.belley.fr/")).toBeNull();
  });

  describe("sur un sous-domaine trompeur", () => {
    it("bloque quand un domaine légitime est déguisé en sous-domaine", () => {
      const verdict = analyse(["impots.gouv.fr"], "https://impots.gouv.fr.connexion.com/");
      expect(verdict?.severite).toBe("blocage");
      expect(verdict?.classe).toBe("sous-domaine-trompeur");
      expect(verdict?.domaineImite).toBe("impots.gouv.fr");
    });
  });

  describe("sur un homoglyphe", () => {
    it("bloque un caractère cyrillique déguisé en latin", () => {
      const verdict = analyse(["belley.fr"], "https://bеlley.fr/");
      expect(verdict?.severite).toBe("blocage");
      expect(verdict?.classe).toBe("homoglyphe");
      expect(verdict?.domaineImite).toBe("belley.fr");
    });

    it("bloque un zéro déguisé en o", () => {
      const verdict = analyse(["impots.gouv.fr"], "https://impots.g0uv.fr/");
      expect(verdict?.severite).toBe("blocage");
      expect(verdict?.domaineImite).toBe("impots.gouv.fr");
    });

    it("bloque un rn déguisé en m", () => {
      expect(analyse(["ameli.fr"], "https://arneli.fr/")?.classe).toBe(
        "homoglyphe",
      );
    });

    it("bloque un caractère que seule la table Unicode connaît", () => {
      const verdict = analyse(["ameli.fr"], "https://\u0251meli.fr/");
      expect(verdict?.severite).toBe("blocage");
      expect(verdict?.classe).toBe("homoglyphe");
      expect(verdict?.domaineImite).toBe("ameli.fr");
    });

    it("bloque un caractère que la table Unicode rattache à une lettre rare", () => {
      const verdict = analyse(["impots.gouv.fr"], "https://impo\u0442s.fr/");
      expect(verdict?.severite).toBe("blocage");
      expect(verdict?.domaineImite).toBe("impots.gouv.fr");
    });

    it("ne bloque pas une graphie accentuée légitime", () => {
      const verdict = analyse(["mairie-luce.fr"], "https://mairie-lucé.fr/");
      expect(verdict?.severite).not.toBe("blocage");
    });
  });

  describe("sur une permutation de TLD", () => {
    it("avertit seulement entre extensions de confiance", () => {
      const verdict = analyse(["belley.fr"], "https://belley.com/");
      expect(verdict?.severite).toBe("avertissement");
      expect(verdict?.classe).toBe("permutation-de-tld");
    });

    it("bloque l'usurpation d'un domaine institutionnel", () => {
      const verdict = analyse(["impots.gouv.fr"], "https://impots.com/");
      expect(verdict?.severite).toBe("blocage");
    });

    it("bloque sous une extension à risque", () => {
      expect(analyse(["belley.fr"], "https://belley.xyz/")?.severite).toBe(
        "blocage",
      );
    });

    it("reconnaît un suffixe absorbé dans l'étiquette", () => {
      expect(analyse(["ameli.fr"], "https://ameli-fr.com/")?.classe).toBe(
        "permutation-de-tld",
      );
    });

    it("bloque un suffixe absorbé hors des extensions de confiance", () => {
      expect(analyse(["ameli.fr"], "https://ameli-fr.com/")?.severite).toBe(
        "blocage",
      );
    });

    it("avertit seulement d'un suffixe absorbé sous une extension de confiance", () => {
      expect(analyse(["belley.fr"], "https://belley-fr.fr/")?.severite).toBe(
        "avertissement",
      );
    });
  });

  describe("sur un combosquat", () => {
    it("exige un mot d'hameçonnage en plus du nom imité", () => {
      expect(analyse(["belley.fr"], "https://belley-tourisme.com/")).toBeNull();
      expect(
        analyse(["belley.fr"], "https://mairie-belley-officiel.xyz/")?.classe,
      ).toBe("combosquat");
    });

    it("désigne le nom imité plutôt qu'un mot générique", () => {
      const verdict = analyse(
        ["belley.fr", "mairie.com"],
        "https://mairie-belley-officiel.xyz/",
      );
      expect(verdict?.domaineImite).toBe("belley.fr");
    });

    it("bloque hors des extensions de confiance, même pour un domaine non institutionnel", () => {
      const verdict = analyse(["ameli.fr"], "https://ameli-remboursement.com/");
      expect(verdict?.severite).toBe("blocage");
      expect(verdict?.classe).toBe("combosquat");
    });

    it("avertit seulement sous une extension de confiance", () => {
      expect(
        analyse(["ameli.fr"], "https://ameli-remboursement.fr/")?.severite,
      ).toBe("avertissement");
    });

    it.each(["ameli-gouv.com", "ameligouv.com", "amelifr.com", "ameli-gouvfr.com", "gouv-ameli.com"])(
      "prend « gouv » ou « fr » dans le nom pour un indice : %s",
      (domaine) => {
        const verdict = analyse(["ameli.fr"], `https://${domaine}/`);
        expect(verdict?.severite).toBe("blocage");
        expect(verdict?.domaineImite).toBe("ameli.fr");
      },
    );
  });

  describe("sur une manipulation de séparateurs", () => {
    it("avertit sans bloquer, les graphies multiples étant courantes", () => {
      const verdict = analyse(
        ["agglo-saint-nazaire.fr"],
        "https://agglosaintnazaire.fr/",
      );
      expect(verdict?.severite).toBe("avertissement");
      expect(verdict?.classe).toBe("separateur");
    });
  });

  describe("sur une faute de frappe", () => {
    it("avertit sur un nom suffisamment long", () => {
      const verdict = analyse(
        ["service-public.fr"],
        "https://service-publlic.fr/",
      );
      expect(verdict?.severite).toBe("avertissement");
      expect(verdict?.classe).toBe("distance-d-edition");
    });

    it("ramène les homoglyphes avant de compter les écarts", () => {
      const verdict = analyse(
        ["service-public.fr"],
        "https://servlce-pub1ic.fr/",
      );
      expect(verdict?.severite).toBe("avertissement");
      expect(verdict?.classe).toBe("distance-d-edition");
      expect(verdict?.domaineImite).toBe("service-public.fr");
    });

    it("compte aussi l'écart sans ramener les homoglyphes, qu'une omission peut créer", () => {
      const verdict = analyse(["mairie-ranspach.fr"], "https://mairie-rnspach.fr/");
      expect(verdict?.classe).toBe("distance-d-edition");
      expect(verdict?.domaineImite).toBe("mairie-ranspach.fr");
    });

    it("se tait sur un nom trop court pour être discriminant", () => {
      expect(analyse(["belley.fr"], "https://bellry.fr/")).toBeNull();
    });
  });

  describe("sur un service prioritaire au nom court", () => {
    const PRIORITAIRES = ["impots.gouv.fr", "ameli.fr", "caf.fr"];
    const analyseAvecPrioritaires = (url: string) =>
      analyseLUrl(
        construisLIndexDeRecherche([...PRIORITAIRES, "belley.fr"], PRIORITAIRES),
        SANS_EXCLUSION,
        url,
      );

    it.each(["imp0t.fr", "imptos.fr", "impot.com"])(
      "avertit d'un seul écart sans autre indice, à partir de 6 lettres : %s",
      (domaine) => {
        const verdict = analyseAvecPrioritaires(`https://${domaine}/`);
        expect(verdict?.severite).toBe("avertissement");
        expect(verdict?.classe).toBe("distance-d-edition");
        expect(verdict?.domaineImite).toBe("impots.gouv.fr");
      },
    );

    it.each([
      ["imp0t-gouv.com", "impots.gouv.fr"],
      ["impot-paiement.com", "impots.gouv.fr"],
      ["ame1i-paiement.com", "ameli.fr"],
      ["amelli-gouv.com", "ameli.fr"],
      ["caf-paiement.com", "caf.fr"],
      ["cаf-paiement.com", "caf.fr"],
      ["imp0t.xyz", "impots.gouv.fr"],
    ])("bloque avec un indice hors des extensions de confiance : %s", (domaine, imite) => {
      const verdict = analyseAvecPrioritaires(`https://${domaine}/`);
      expect(verdict?.severite).toBe("blocage");
      expect(verdict?.domaineImite).toBe(imite);
    });

    it("avertit seulement avec un indice sous une extension de confiance", () => {
      expect(analyseAvecPrioritaires("https://caf-paiement.fr/")?.severite).toBe(
        "avertissement",
      );
    });

    it.each(["amelie.fr", "cat.fr", "cafe.fr"])(
      "exige un indice sous 6 lettres : %s",
      (domaine) => {
        expect(analyseAvecPrioritaires(`https://${domaine}/`)).toBeNull();
      },
    );

    it.each(["car-paiement.com", "c4f-paiement.com"])(
      "ne tolère que les homoglyphes jusqu'à 4 lettres, même avec un indice : %s",
      (domaine) => {
        expect(analyseAvecPrioritaires(`https://${domaine}/`)).toBeNull();
      },
    );

    it("ne cherche pas le service dans un nom composé sans indice", () => {
      expect(analyseAvecPrioritaires("https://cat-photos.com/")).toBeNull();
    });

    it("laisse les autres noms courts aux seuils habituels", () => {
      expect(analyseAvecPrioritaires("https://bellry.fr/")).toBeNull();
      expect(analyseAvecPrioritaires("https://bellry-paiement.com/")).toBeNull();
    });
  });
});
