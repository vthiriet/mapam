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

export const LARGEUR_IDEE = 160;
export const HAUTEUR_IDEE = 48;
export const ECART_HORIZONTAL = 80; // espace entre une idée parente et ses enfants
export const ECART_VERTICAL = 16; // espace entre deux idées voisines

export const DISPOSITIONS = ["cote", "autour"];

// Distance horizontale entre le centre d'une idée parente et le centre de ses enfants
// quand ils sont en colonne. C'est aussi le rayon de l'arc de cercle « autour ».
const RAYON = LARGEUR_IDEE + ECART_HORIZONTAL;
// Pas vertical entre deux idées voisines (une hauteur d'idée + l'écart).
const PAS = HAUTEUR_IDEE + ECART_VERTICAL;

// La disposition d'une idée, avec la valeur par défaut si elle n'a jamais été choisie.
export function dispositionDe(idee) {
  if (DISPOSITIONS.includes(idee.disposition)) return idee.disposition;
  return idee.parente === null ? "autour" : "cote";
}

// Le centre d'une idée placée à cette position (coin en haut à gauche).
function centreDe(position) {
  return { x: position.x + LARGEUR_IDEE / 2, y: position.y + HAUTEUR_IDEE / 2 };
}

// Coin en haut à gauche d'une idée dont le centre est ici (arrondi au pixel).
function coinDe(centre) {
  return { x: Math.round(centre.x - LARGEUR_IDEE / 2), y: Math.round(centre.y - HAUTEUR_IDEE / 2) };
}

// Le côté vers lequel une idée « regarde » : +1 à droite, -1 à gauche.
// L'idée centrale regarde à droite ; une autre idée regarde du côté opposé
// à son idée parente.
function sensDe(idee, positions) {
  if (idee.parente === null) return 1;
  const ici = positions.get(idee.id);
  const parente = positions.get(idee.parente);
  return ici.x < parente.x ? -1 : 1;
}

// Distance horizontale minimale (de centre à centre) en disposition « autour » :
// on garde toujours au moins 40 pixels entre les bords, pour que la branche
// ait la place de faire sa courbe.
const DECALAGE_MINIMUM = LARGEUR_IDEE + 40;

// Distance horizontale (de centre à centre) d'une idée enfant placée à la hauteur
// « dy » de son idée parente. En colonne, c'est toujours RAYON. Autour, les idées
// sont sur un cercle de rayon « r » centré sur l'idée parente : plus une idée est
// haute ou basse, plus elle se rapproche de l'axe, et toutes sont à la même distance.
function decalage(dy, disposition, r) {
  if (disposition === "cote") return RAYON;
  return Math.max(DECALAGE_MINIMUM, Math.sqrt(Math.max(0, r * r - dy * dy)));
}

// ---------------------------------------------------------------------------
// Placer une nouvelle idée enfant
// ---------------------------------------------------------------------------

// Vrai si deux idées placées à ces positions se chevauchent (ou se touchent presque).
function seChevauchent(a, b) {
  return (
    Math.abs(a.x - b.x) < LARGEUR_IDEE + ECART_VERTICAL &&
    Math.abs(a.y - b.y) < HAUTEUR_IDEE + ECART_VERTICAL
  );
}

// Trouve une place libre pour une nouvelle idée enfant de « parente »,
// selon sa disposition. Renvoie la position (coin en haut à gauche).
export function placeLibre(carte, parente) {
  const positions = new Map(carte.idees.map((i) => [i.id, i.position]));
  const enfants = carte.idees.filter((i) => i.parente === parente.id);
  const libre = (p) => !carte.idees.some((autre) => seChevauchent(p, autre.position));
  const c = centreDe(parente.position);

  if (dispositionDe(parente) === "autour") {
    // Le côté qui a le moins d'idées enfants (à égalité : la droite).
    let sens = sensDe(parente, positions);
    if (parente.parente === null) {
      const aDroite = enfants.filter((e) => e.position.x >= parente.position.x).length;
      sens = aDroite <= enfants.length - aDroite ? 1 : -1;
    }
    // On essaie au milieu, puis un cran au-dessus, un cran en dessous, et ainsi de suite.
    const r = RAYON + HAUTEUR_IDEE;
    for (let n = 0; n < 60; n++) {
      const dy = (n % 2 === 0 ? 1 : -1) * Math.ceil(n / 2) * PAS;
      const essai = coinDe({ x: c.x + sens * decalage(dy, "autour", r), y: c.y + dy });
      if (libre(essai)) return essai;
    }
  }

  // Sur le côté : en colonne, sous les idées voisines, puis plus bas tant que c'est occupé.
  const sens = sensDe(parente, positions);
  const x = Math.round(c.x + sens * RAYON - LARGEUR_IDEE / 2);
  let y =
    enfants.length === 0
      ? parente.position.y
      : Math.max(...enfants.map((v) => v.position.y)) + PAS;
  while (!libre({ x, y })) y += PAS;
  return { x, y };
}

// ---------------------------------------------------------------------------
// Réharmoniser : replacer proprement toute la descendance d'une idée
// ---------------------------------------------------------------------------

// Hauteur de la « bande » qu'occupe une idée avec toute sa descendance.
// Les bandes de deux idées voisines ne se recouvrent jamais : c'est ce qui
// garantit qu'aucune idée n'en chevauche une autre après rangement.
function hauteurBande(carte, idee, memo) {
  if (memo.has(idee.id)) return memo.get(idee.id);
  const enfants = carte.idees.filter((i) => i.parente === idee.id);
  const hauteur = Math.max(HAUTEUR_IDEE, hauteurPile(carte, enfants, memo));
  memo.set(idee.id, hauteur);
  return hauteur;
}

// Hauteur d'une pile d'idées voisines, chacune avec sa bande, séparées par l'écart.
function hauteurPile(carte, idees, memo) {
  if (idees.length === 0) return 0;
  return idees.reduce((somme, i) => somme + hauteurBande(carte, i, memo), 0) + ECART_VERTICAL * (idees.length - 1);
}

// Angle d'une idée vue depuis le centre de « parente », en partant du haut
// et en tournant dans le sens des aiguilles d'une montre (de 0 à 2π).
function angle(position, centreParente) {
  const c = centreDe(position);
  const a = Math.atan2(c.x - centreParente.x, -(c.y - centreParente.y));
  return a < 0 ? a + 2 * Math.PI : a;
}

// Partage les idées enfants de l'idée centrale entre la droite et la gauche,
// en gardant l'ordre dans lequel on les voit en faisant le tour de la carte,
// et de façon que les deux côtés aient à peu près la même hauteur.
// Renvoie [droite, gauche], chacune rangée de haut en bas.
function repartirAutourDuCentre(carte, enfants, positions, centrale, memo) {
  const c = centreDe(positions.get(centrale.id));
  const tour = [...enfants].sort((a, b) => angle(positions.get(a.id), c) - angle(positions.get(b.id), c));
  // On essaie chaque coupure possible et on garde la plus équilibrée
  // (à égalité, celle qui partage le nombre d'idées le plus également).
  let meilleure = Math.ceil(tour.length / 2);
  let meilleurEcart = Infinity;
  for (let k = 0; k <= tour.length; k++) {
    const ecart = Math.abs(hauteurPile(carte, tour.slice(0, k), memo) - hauteurPile(carte, tour.slice(k), memo));
    const plusProche = Math.abs(k - tour.length / 2) < Math.abs(meilleure - tour.length / 2);
    if (ecart < meilleurEcart || (ecart === meilleurEcart && plusProche)) {
      meilleure = k;
      meilleurEcart = ecart;
    }
  }
  return [tour.slice(0, meilleure), tour.slice(meilleure).reverse()];
}

// Place les idées d'une pile d'un côté de l'idée parente (de centre « c »),
// puis, une par une, leur propre descendance.
function placerPile(carte, pile, c, sens, disposition, positions, memo) {
  if (pile.length === 0) return;
  const total = hauteurPile(carte, pile, memo);
  let haut = c.y - total / 2;
  const hauteurs = pile.map((i) => {
    const bande = hauteurBande(carte, i, memo);
    const dy = haut + bande / 2 - c.y;
    haut += bande + ECART_VERTICAL;
    return dy;
  });
  // Le rayon du cercle : juste assez grand pour que les idées du haut et du bas
  // restent à la distance minimale, et jamais plus court qu'en colonne.
  const r = Math.max(RAYON, Math.hypot(DECALAGE_MINIMUM, Math.max(...hauteurs.map(Math.abs))));
  pile.forEach((idee, n) => {
    const dy = hauteurs[n];
    positions.set(idee.id, coinDe({ x: c.x + sens * decalage(dy, disposition, r), y: c.y + dy }));
  });
  for (const idee of pile) placerDescendance(carte, idee, positions, memo);
}

// Replace les idées enfants d'une idée (qui, elle, ne bouge pas), puis leur descendance.
function placerDescendance(carte, idee, positions, memo) {
  const enfants = carte.idees.filter((i) => i.parente === idee.id);
  if (enfants.length === 0) return;
  const c = centreDe(positions.get(idee.id));
  const disposition = dispositionDe(idee);
  if (disposition === "autour" && idee.parente === null) {
    const [droite, gauche] = repartirAutourDuCentre(carte, enfants, positions, idee, memo);
    placerPile(carte, droite, c, 1, disposition, positions, memo);
    placerPile(carte, gauche, c, -1, disposition, positions, memo);
    return;
  }
  // On garde l'ordre de haut en bas dans lequel on voit les idées.
  const pile = [...enfants].sort((a, b) => positions.get(a.id).y - positions.get(b.id).y);
  placerPile(carte, pile, c, sensDe(idee, positions), disposition, positions, memo);
}

// Réharmonise toute la descendance de l'idée « id » : chaque idée enfant est à la
// même distance de son idée parente, et les idées voisines sont régulièrement
// espacées. L'idée « id » elle-même ne bouge pas. Renvoie une nouvelle carte.
export function harmoniser(carte, id) {
  const idee = carte.idees.find((i) => i.id === id);
  if (!idee) {
    throw new Error(`Aucune idée ne porte l'identifiant « ${id} ».`);
  }
  const positions = new Map(carte.idees.map((i) => [i.id, i.position]));
  placerDescendance(carte, idee, positions, new Map());
  const bouge = carte.idees.some((i) => {
    const p = positions.get(i.id);
    return p.x !== i.position.x || p.y !== i.position.y;
  });
  if (!bouge) return carte;
  return {
    ...carte,
    modifieeLe: new Date().toISOString(),
    idees: carte.idees.map((i) => ({ ...i, position: positions.get(i.id) })),
  };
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
