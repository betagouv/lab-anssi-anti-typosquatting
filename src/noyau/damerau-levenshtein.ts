const AU_DELA_DE_LA_BORNE = (distanceMaximale: number): number =>
  distanceMaximale + 1;

export const distanceDeDamerauLevenshtein = (
  gauche: string,
  droite: string,
  distanceMaximale: number = Number.POSITIVE_INFINITY,
): number => {
  if (gauche === droite) return 0;
  if (gauche.length === 0) return droite.length;
  if (droite.length === 0) return gauche.length;

  const ecartDeLongueur = Math.abs(gauche.length - droite.length);
  if (ecartDeLongueur > distanceMaximale) {
    return AU_DELA_DE_LA_BORNE(distanceMaximale);
  }

  let avantDerniereLigne = new Array<number>(droite.length + 1).fill(0);
  let lignePrecedente = Array.from({ length: droite.length + 1 }, (_, j) => j);
  let ligneCourante = new Array<number>(droite.length + 1).fill(0);
  let minimumDeLaLignePrecedente = 0;

  for (let i = 1; i <= gauche.length; i++) {
    ligneCourante[0] = i;
    let minimumDeLaLigne = i;
    const caractereGauche = gauche[i - 1];

    for (let j = 1; j <= droite.length; j++) {
      const caracteresIdentiques = caractereGauche === droite[j - 1];
      const suppression = lignePrecedente[j]! + 1;
      const insertion = ligneCourante[j - 1]! + 1;
      const substitution =
        lignePrecedente[j - 1]! + (caracteresIdentiques ? 0 : 1);

      let distance = Math.min(suppression, insertion, substitution);

      const estUneInversion =
        i > 1 &&
        j > 1 &&
        caractereGauche === droite[j - 2] &&
        gauche[i - 2] === droite[j - 1];
      if (estUneInversion) {
        distance = Math.min(distance, avantDerniereLigne[j - 2]! + 1);
      }

      ligneCourante[j] = distance;
      if (distance < minimumDeLaLigne) minimumDeLaLigne = distance;
    }

    const aucuneInversionNePeutRevenirSousLaBorne =
      minimumDeLaLignePrecedente + 1 > distanceMaximale;
    if (
      minimumDeLaLigne > distanceMaximale &&
      aucuneInversionNePeutRevenirSousLaBorne
    ) {
      return AU_DELA_DE_LA_BORNE(distanceMaximale);
    }

    minimumDeLaLignePrecedente = minimumDeLaLigne;
    [avantDerniereLigne, lignePrecedente, ligneCourante] = [
      lignePrecedente,
      ligneCourante,
      avantDerniereLigne,
    ];
  }

  return lignePrecedente[droite.length]!;
};
