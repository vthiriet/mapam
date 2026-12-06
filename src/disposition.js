// La disposition des idées : où placer les idées enfants autour de leur idée parente.
// Comme carte.js, ce fichier ne sait rien de l'écran : on peut le tester tout seul.
//
// Chaque idée a une « disposition » pour ses idées enfants :
//   - "cote"   : les idées enfants sont alignées en colonne sur le côté extérieur
//                (à droite pour l'idée centrale ; à gauche pour une idée placée
//                à gauche de son idée parente, pour ne pas revenir en arrière) ;
//   - "autour" : les idées enfants sont réparties sur un arc de cercle, toutes à la
//                même distance de leur idée parente. Pour l'idée centrale, c'est à
//                droite ET à gauche ; pour une autre idée, c'est un arc du côté
//                extérieur (le côté de son idée parente reste libre pour sa branche).
// Par défaut, l'idée centrale est « autour » et les autres idées « sur le côté ».
//
// Les distances se mesurent de bord à bord (les idées n'ont pas toutes la même
// largeur) et sont multipliées par l'espacement de la carte (compact ↔ aéré).

import { HAUTEUR_IDEE, LARGEUR_REFERENCE, largeurDe } from "./geometrie.js";
import { idsDescendance, idsCachees } from "./arbre.js";

export { HAUTEUR_IDEE } from "./geometrie.js";
export const ECART_HORIZONTAL = 80; // espace entre une idée parente et ses enfants (espacement normal)
export const ECART_VERTICAL = 16; // espace entre deux idées voisines (espacement normal)
const ECART_MINIMUM = 40; // en disposition « autour », place minimale pour la courbe de la branche

export const DISPOSITIONS = ["cote", "autour"];
export const ESPACEMENT_MIN = 0.5;
export const ESPACEMENT_MAX = 2;

// La disposition d'une idée, avec la valeur par défaut si elle n'a jamais été choisie.
export function dispositionDe(idee) {
  if (DISPOSITIONS.includes(idee.disposition)) return idee.disposition;
  return idee.parente === null ? "autour" : "cote";
}

// L'espacement de la carte : 1 = normal, plus petit = compact, plus grand = aéré.
export function espacementDe(carte) {
  const e = carte.reglages?.espacement;
  return typeof e === "number" && Number.isFinite(e) ? Math.min(ESPACEMENT_MAX, Math.max(ESPACEMENT_MIN, e)) : 1;
}

// Les distances à utiliser pour cette carte.
function distances(carte) {
  const e = espacementDe(carte);
  const horizontal = ECART_HORIZONTAL * e;
  const vertical = ECART_VERTICAL * e;
  return {
    horizontal,
    vertical,
    minimum: ECART_MINIMUM * e,
    pas: HAUTEUR_IDEE + vertical, // d'une idée à sa voisine, en hauteur
    rayon: LARGEUR_REFERENCE + horizontal, // rayon du cercle « autour », de centre à centre
  };
}

// Le centre d'une idée de largeur « largeur » placée à cette position (coin en haut à gauche).
function centre(position, largeur) {
  return { x: position.x + largeur / 2, y: position.y + HAUTEUR_IDEE / 2 };
}

// Coin en haut à gauche d'une idée dont le centre est ici (arrondi au pixel).
function coin(c, largeur) {
  return { x: Math.round(c.x - largeur / 2), y: Math.round(c.y - HAUTEUR_IDEE / 2) };
}

// Le côté vers lequel une idée « regarde » : +1 à droite, -1 à gauche.
// L'idée centrale regarde à droite ; une autre idée regarde du côté opposé
// à son idée parente.
function sensDe(idee, positions, largeurs) {
  if (idee.parente === null) return 1;
  const ici = centre(positions.get(idee.id), largeurs.get(idee.id));
  const parente = centre(positions.get(idee.parente), largeurs.get(idee.parente));
  return ici.x < parente.x ? -1 : 1;
}

// Espace horizontal (de bord à bord) entre une idée parente et une idée enfant
// placée à la hauteur « dy ». En colonne, c'est toujours le même. Autour, les idées
// sont sur un cercle de rayon « r » : plus une idée est haute ou basse, plus elle
// se rapproche de l'axe, et toutes sont à la même distance.
function ecartHorizontal(dy, disposition, r, d) {
  if (disposition === "cote") return d.horizontal;
  return Math.max(d.minimum, Math.sqrt(Math.max(0, r * r - dy * dy)) - LARGEUR_REFERENCE);
}

// Centre d'une idée enfant de largeur « lc », du côté « sens » d'une idée parente
// de centre « c » et de largeur « lp », à l'écart « ecart » et à la hauteur « dy ».
function centreEnfant(c, lp, lc, sens, ecart, dy) {
  return { x: c.x + sens * (lp / 2 + ecart + lc / 2), y: c.y + dy };
}

// ---------------------------------------------------------------------------
// Placer une nouvelle idée enfant
// ---------------------------------------------------------------------------

// Vrai si deux rectangles se chevauchent (ou se touchent presque).
function seChevauchent(a, b, marge) {
  return (
    a.x < b.x + b.largeur + marge &&
    b.x < a.x + a.largeur + marge &&
    a.y < b.y + HAUTEUR_IDEE + marge &&
    b.y < a.y + HAUTEUR_IDEE + marge
  );
}

// Trouve une place libre pour une nouvelle idée enfant de « parente », de largeur
// « largeur », selon la disposition de « parente ». Renvoie la position (coin en haut à gauche).
export function placeLibre(carte, parente, largeur = LARGEUR_REFERENCE) {
  const d = distances(carte);
  const positions = new Map(carte.idees.map((i) => [i.id, i.position]));
  const largeurs = new Map(carte.idees.map((i) => [i.id, largeurDe(i)]));
  const cachees = idsCachees(carte);
  const occupes = carte.idees
    .filter((i) => !cachees.has(i.id))
    .map((i) => ({ x: i.position.x, y: i.position.y, largeur: largeurs.get(i.id) }));
  const libre = (p) => !occupes.some((o) => seChevauchent({ ...p, largeur }, o, d.vertical));
  const enfants = carte.idees.filter((i) => i.parente === parente.id);
  const lp = largeurs.get(parente.id);
  const c = centre(parente.position, lp);

  if (dispositionDe(parente) === "autour") {
    // Le côté qui a le moins d'idées enfants (à égalité : la droite).
    let sens = sensDe(parente, positions, largeurs);
    if (parente.parente === null) {
      const aDroite = enfants.filter((e) => centre(e.position, largeurs.get(e.id)).x >= c.x).length;
      sens = aDroite <= enfants.length - aDroite ? 1 : -1;
    }
    // On essaie au milieu, puis un cran au-dessus, un cran en dessous, et ainsi de suite.
    const r = d.rayon + HAUTEUR_IDEE;
    for (let n = 0; n < 60; n++) {
      const dy = (n % 2 === 0 ? 1 : -1) * Math.ceil(n / 2) * d.pas;
      const essai = coin(centreEnfant(c, lp, largeur, sens, ecartHorizontal(dy, "autour", r, d), dy), largeur);
      if (libre(essai)) return essai;
    }
  }

  // Sur le côté : en colonne, sous les idées voisines, puis plus bas tant que c'est occupé.
  const sens = sensDe(parente, positions, largeurs);
  const x = coin(centreEnfant(c, lp, largeur, sens, d.horizontal, 0), largeur).x;
  let y = enfants.length === 0 ? parente.position.y : Math.max(...enfants.map((v) => v.position.y)) + d.pas;
  while (!libre({ x, y })) y += d.pas;
  return { x, y };
}

// ---------------------------------------------------------------------------
// Réharmoniser : replacer proprement toute la descendance d'une idée
// ---------------------------------------------------------------------------

// Tout ce dont on a besoin pendant un rangement.
function preparer(carte) {
  return {
    carte,
    d: distances(carte),
    positions: new Map(carte.idees.map((i) => [i.id, i.position])),
    largeurs: new Map(carte.idees.map((i) => [i.id, largeurDe(i)])),
    bandes: new Map(),
  };
}

// Les idées enfants à placer. Celles d'une idée pliée sont cachées : elles ne
// prennent pas de place, et suivent simplement leur idée pliée (voir placerPile).
function enfantsDe(r, idee) {
  if (idee.pliee) return [];
  return r.carte.idees.filter((i) => i.parente === idee.id);
}

// Décale toute la descendance d'une idée de (dx, dy).
function deplacerDescendance(r, idee, dx, dy) {
  if (dx === 0 && dy === 0) return;
  for (const id of idsDescendance(r.carte, idee.id)) {
    if (id === idee.id) continue;
    const p = r.positions.get(id);
    r.positions.set(id, { x: p.x + dx, y: p.y + dy });
  }
}

// Hauteur de la « bande » qu'occupe une idée avec toute sa descendance.
// Les bandes de deux idées voisines ne se recouvrent jamais : c'est ce qui
// garantit qu'aucune idée n'en chevauche une autre après rangement.
function hauteurBande(r, idee) {
  if (!r.bandes.has(idee.id)) {
    r.bandes.set(idee.id, Math.max(HAUTEUR_IDEE, hauteurPile(r, enfantsDe(r, idee))));
  }
  return r.bandes.get(idee.id);
}

// Hauteur d'une pile d'idées voisines, chacune avec sa bande, séparées par l'écart.
function hauteurPile(r, idees) {
  if (idees.length === 0) return 0;
  return idees.reduce((somme, i) => somme + hauteurBande(r, i), 0) + r.d.vertical * (idees.length - 1);
}

// Angle d'une idée vue depuis le centre « c », en partant du haut
// et en tournant dans le sens des aiguilles d'une montre (de 0 à 2π).
function angle(r, idee, c) {
  const ici = centre(r.positions.get(idee.id), r.largeurs.get(idee.id));
  const a = Math.atan2(ici.x - c.x, -(ici.y - c.y));
  return a < 0 ? a + 2 * Math.PI : a;
}

// Partage les idées enfants de l'idée centrale entre la droite et la gauche,
// en gardant l'ordre dans lequel on les voit en faisant le tour de la carte,
// et de façon que les deux côtés aient à peu près la même hauteur.
// Renvoie [droite, gauche], chacune rangée de haut en bas.
function repartirAutourDuCentre(r, enfants, c) {
  const tour = [...enfants].sort((a, b) => angle(r, a, c) - angle(r, b, c));
  // On essaie chaque coupure possible et on garde la plus équilibrée
  // (à égalité, celle qui partage le nombre d'idées le plus également, puis
  // celle qui met une idée de plus à droite).
  let meilleure = Math.ceil(tour.length / 2);
  let meilleurEcart = Infinity;
  for (let k = tour.length; k >= 0; k--) {
    const ecart = Math.abs(hauteurPile(r, tour.slice(0, k)) - hauteurPile(r, tour.slice(k)));
    const plusProche = Math.abs(k - tour.length / 2) < Math.abs(meilleure - tour.length / 2);
    if (ecart < meilleurEcart || (ecart === meilleurEcart && plusProche)) {
      meilleure = k;
      meilleurEcart = ecart;
    }
  }
  return [tour.slice(0, meilleure), tour.slice(meilleure).reverse()];
}

// Place les idées d'une pile d'un côté de l'idée parente, puis, une par une,
// leur propre descendance.
function placerPile(r, parente, pile, sens, disposition) {
  if (pile.length === 0) return;
  const lp = r.largeurs.get(parente.id);
  const c = centre(r.positions.get(parente.id), lp);
  const total = hauteurPile(r, pile);
  let haut = c.y - total / 2;
  const hauteurs = pile.map((i) => {
    const bande = hauteurBande(r, i);
    const dy = haut + bande / 2 - c.y;
    haut += bande + r.d.vertical;
    return dy;
  });
  // Le rayon du cercle : juste assez grand pour que les idées du haut et du bas
  // gardent l'écart minimal, et jamais plus court qu'en colonne.
  const rayon = Math.max(
    r.d.rayon,
    Math.hypot(LARGEUR_REFERENCE + r.d.minimum, Math.max(...hauteurs.map(Math.abs))),
  );
  pile.forEach((idee, n) => {
    const dy = hauteurs[n];
    const lc = r.largeurs.get(idee.id);
    const ecart = ecartHorizontal(dy, disposition, rayon, r.d);
    const avant = r.positions.get(idee.id);
    const apres = coin(centreEnfant(c, lp, lc, sens, ecart, dy), lc);
    r.positions.set(idee.id, apres);
    // Les idées cachées sous une idée pliée la suivent sans changer de forme.
    if (idee.pliee) deplacerDescendance(r, idee, apres.x - avant.x, apres.y - avant.y);
  });
  for (const idee of pile) placerDescendance(r, idee);
}

// Replace les idées enfants d'une idée (qui, elle, ne bouge pas), puis leur descendance.
function placerDescendance(r, idee) {
  const enfants = enfantsDe(r, idee);
  if (enfants.length === 0) return;
  const disposition = dispositionDe(idee);
  if (disposition === "autour" && idee.parente === null) {
    const c = centre(r.positions.get(idee.id), r.largeurs.get(idee.id));
    const [droite, gauche] = repartirAutourDuCentre(r, enfants, c);
    placerPile(r, idee, droite, 1, disposition);
    placerPile(r, idee, gauche, -1, disposition);
    return;
  }
  // On garde l'ordre de haut en bas dans lequel on voit les idées.
  const pile = [...enfants].sort((a, b) => r.positions.get(a.id).y - r.positions.get(b.id).y);
  placerPile(r, idee, pile, sensDe(idee, r.positions, r.largeurs), disposition);
}

// Réharmonise toute la descendance de l'idée « id » : chaque idée enfant est à la
// même distance de son idée parente, et les idées voisines sont régulièrement
// espacées. L'idée « id » elle-même ne bouge pas. Renvoie une nouvelle carte.
export function harmoniser(carte, id) {
  const idee = carte.idees.find((i) => i.id === id);
  if (!idee) {
    throw new Error(`Aucune idée ne porte l'identifiant « ${id} ».`);
  }
  const r = preparer(carte);
  placerDescendance(r, idee);
  const bouge = carte.idees.some((i) => {
    const p = r.positions.get(i.id);
    return p.x !== i.position.x || p.y !== i.position.y;
  });
  if (!bouge) return carte;
  return {
    ...carte,
    modifieeLe: new Date().toISOString(),
    idees: carte.idees.map((i) => ({ ...i, position: r.positions.get(i.id) })),
  };
}

// Réharmonise toute la carte, depuis l'idée centrale.
export function harmoniserTout(carte) {
  return harmoniser(carte, carte.idees.find((i) => i.parente === null).id);
}

// Choisit la disposition des idées enfants d'une idée, puis réharmonise
// sa descendance pour l'appliquer tout de suite. Renvoie une nouvelle carte.
export function modifierDisposition(carte, id, disposition) {
  if (!DISPOSITIONS.includes(disposition)) {
    throw new Error(`« ${disposition} » n'est pas une disposition de Mapam.`);
  }
  const idee = carte.idees.find((i) => i.id === id);
  if (!idee) {
    throw new Error(`Aucune idée ne porte l'identifiant « ${id} ».`);
  }
  const avecDisposition =
    idee.disposition === disposition
      ? carte
      : {
          ...carte,
          modifieeLe: new Date().toISOString(),
          idees: carte.idees.map((i) => (i.id === id ? { ...i, disposition } : i)),
        };
  return harmoniser(avecDisposition, id);
}

// Change l'espacement de la carte (entre ESPACEMENT_MIN et ESPACEMENT_MAX),
// puis réharmonise toute la carte pour l'appliquer. Renvoie une nouvelle carte.
export function modifierEspacement(carte, espacement) {
  const e = Math.min(ESPACEMENT_MAX, Math.max(ESPACEMENT_MIN, Number(espacement)));
  if (!Number.isFinite(e)) throw new Error(`« ${espacement} » n'est pas un espacement.`);
  const avecReglage =
    carte.reglages?.espacement === e
      ? carte
      : { ...carte, modifieeLe: new Date().toISOString(), reglages: { ...carte.reglages, espacement: e } };
  return harmoniserTout(avecReglage);
}

// ---------------------------------------------------------------------------
// Monter ou descendre une idée parmi ses idées voisines
// ---------------------------------------------------------------------------

// Les idées voisines de « idee » (elle comprise), dans l'ordre où on les voit
// de haut en bas dans leur colonne. Pour les enfants de l'idée centrale disposés
// tout autour, il y a deux colonnes : on renvoie celle où se trouve « idee ».
function colonneDe(r, idee) {
  const parente = r.carte.idees.find((i) => i.id === idee.parente);
  const voisines = enfantsDe(r, parente);
  if (dispositionDe(parente) === "autour" && parente.parente === null) {
    const c = centre(r.positions.get(parente.id), r.largeurs.get(parente.id));
    const [droite, gauche] = repartirAutourDuCentre(r, voisines, c);
    return { parente, colonne: droite.some((i) => i.id === idee.id) ? droite : gauche, droite, gauche };
  }
  return { parente, colonne: [...voisines].sort((a, b) => r.positions.get(a.id).y - r.positions.get(b.id).y) };
}

// Fait monter (sens = -1) ou descendre (sens = +1) une idée d'un cran parmi ses
// idées voisines de la même colonne, puis réharmonise les branches de son idée
// parente. En haut (ou en bas) de sa colonne, rien ne change. Renvoie une nouvelle carte.
export function deplacerParmiVoisines(carte, id, sens) {
  const idee = carte.idees.find((i) => i.id === id);
  if (!idee) throw new Error(`Aucune idée ne porte l'identifiant « ${id} ».`);
  if (idee.parente === null) return carte; // l'idée centrale n'a pas de voisines
  const r = preparer(carte);
  const { parente, colonne, droite, gauche } = colonneDe(r, idee);
  const rang = colonne.findIndex((i) => i.id === id);
  const cible = rang + sens;
  if (cible < 0 || cible >= colonne.length) return carte;
  const nouvelle = [...colonne];
  [nouvelle[rang], nouvelle[cible]] = [nouvelle[cible], nouvelle[rang]];

  // On pose les idées dans le nouvel ordre (des positions provisoires qui ne
  // servent qu'à dire l'ordre), puis on réharmonise pour les placer pour de bon.
  const lp = r.largeurs.get(parente.id);
  const c = centre(r.positions.get(parente.id), lp);
  const provisoires = new Map();
  if (droite) {
    // Autour de l'idée centrale : on refait le tour de la carte dans l'ordre voulu.
    const d = colonne === droite ? nouvelle : droite;
    const g = colonne === gauche ? nouvelle : gauche;
    const tour = [...d, ...[...g].reverse()];
    tour.forEach((i, k) => {
      const a = ((k + 0.5) / tour.length) * 2 * Math.PI;
      provisoires.set(i.id, { x: c.x + 1000 * Math.sin(a), y: c.y - 1000 * Math.cos(a) });
    });
  } else {
    nouvelle.forEach((i, k) => provisoires.set(i.id, { x: r.positions.get(i.id).x, y: c.y + k * 1000 }));
  }
  // Le centre provisoire devient un coin ; les idées cachées sous une idée pliée la suivent.
  const nouvellesPositions = new Map();
  for (const [idBouge, p] of provisoires) {
    const i = carte.idees.find((x) => x.id === idBouge);
    const position = droite ? coin(p, r.largeurs.get(i.id)) : p;
    nouvellesPositions.set(i.id, position);
    if (i.pliee) {
      for (const cachee of idsDescendance(carte, i.id)) {
        if (cachee === i.id) continue;
        const ancienne = carte.idees.find((x) => x.id === cachee).position;
        nouvellesPositions.set(cachee, {
          x: ancienne.x + position.x - i.position.x,
          y: ancienne.y + position.y - i.position.y,
        });
      }
    }
  }
  const provisoire = {
    ...carte,
    idees: carte.idees.map((i) => (nouvellesPositions.has(i.id) ? { ...i, position: nouvellesPositions.get(i.id) } : i)),
  };
  const rangee = harmoniser(provisoire, parente.id);
  return { ...rangee, modifieeLe: new Date().toISOString() };
}
