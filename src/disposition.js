// La disposition des idées : où placer les idées enfants autour de leur idée parente.
// Comme carte.js, ce fichier ne sait rien de l'écran : on peut le tester tout seul.
//
// Chaque idée a une « disposition » pour ses idées enfants :
//   - "cote"   : les idées enfants sont alignées sur le côté extérieur (en colonne
//                à droite ou à gauche, ou en rangée au-dessus ou en dessous) ;
//   - "autour" : pour l'idée centrale, les idées enfants se répartissent sur ses
//                quatre côtés (en haut, à droite, en bas, à gauche) ; pour une autre
//                idée, elles forment un arc de cercle du côté extérieur (le côté de
//                son idée parente reste libre pour sa branche).
// Par défaut, l'idée centrale est « autour » et les autres idées « sur le côté ».
//
// Une branche pousse soit à l'horizontale (axe "h" : vers la droite ou la gauche,
// les idées voisines en colonne), soit à la verticale (axe "v" : vers le haut ou le bas,
// les idées voisines en rangée). Une idée garde l'axe de sa branche, et sa descendance
// pousse dans la même direction qu'elle. L'axe est noté sur chaque idée rangée.
//
// Les distances se mesurent de bord à bord (les idées n'ont pas toutes la même
// largeur) et sont multipliées par l'espacement de la carte (compact ↔ aéré).

import { HAUTEUR_IDEE, LARGEUR_REFERENCE, largeurDe, axeDe } from "./geometrie.js";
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

// Les distances à utiliser pour cette carte, selon l'axe de la branche :
//   - principal : entre une idée parente et ses enfants (dans le sens où la branche pousse) ;
//   - transverse : entre deux idées voisines ;
//   - reference : taille « habituelle » d'une idée dans le sens où la branche pousse ;
//   - minimum : place minimale pour la courbe d'une branche, en disposition « autour ».
function distances(carte, axe) {
  const e = espacementDe(carte);
  if (axe === "h") {
    return { principal: ECART_HORIZONTAL * e, transverse: ECART_VERTICAL * e, reference: LARGEUR_REFERENCE, minimum: ECART_MINIMUM * e };
  }
  // À la verticale, les idées sont côte à côte : un peu plus d'air entre elles, un peu moins entre les rangées.
  return { principal: ECART_HORIZONTAL * 0.75 * e, transverse: ECART_VERTICAL * 1.5 * e, reference: HAUTEUR_IDEE, minimum: ECART_MINIMUM * 0.75 * e };
}

// Le centre d'une idée de largeur « largeur » placée à cette position (coin en haut à gauche).
function centre(position, largeur) {
  return { x: position.x + largeur / 2, y: position.y + HAUTEUR_IDEE / 2 };
}

// Coin en haut à gauche d'une idée dont le centre est ici (arrondi au pixel).
function coin(c, largeur) {
  // (« + 0 » évite le « -0 » que Math.round renvoie parfois, et qui gênerait les comparaisons.)
  return { x: Math.round(c.x - largeur / 2) + 0, y: Math.round(c.y - HAUTEUR_IDEE / 2) + 0 };
}

// Sur l'axe « h », la direction principale est x et la direction transverse y ; sur « v », l'inverse.
const principal = (p, axe) => (axe === "h" ? p.x : p.y);
const transverse = (p, axe) => (axe === "h" ? p.y : p.x);
const point = (valeurPrincipale, valeurTransverse, axe) =>
  axe === "h" ? { x: valeurPrincipale, y: valeurTransverse } : { x: valeurTransverse, y: valeurPrincipale };

// Taille d'une idée dans le sens où la branche pousse, et dans l'autre sens.
const taillePrincipale = (largeur, axe) => (axe === "h" ? largeur : HAUTEUR_IDEE);
const tailleTransverse = (largeur, axe) => (axe === "h" ? HAUTEUR_IDEE : largeur);

// L'axe et le sens (+1 vers la droite ou le bas, -1 vers la gauche ou le haut)
// dans lesquels pousse la descendance d'une idée qui n'est pas l'idée centrale :
// ceux de sa propre branche.
function directionDe(idee, parente, positions, largeurs) {
  const ici = centre(positions.get(idee.id), largeurs.get(idee.id));
  const la = centre(positions.get(parente.id), largeurs.get(parente.id));
  const axe = axeDe({ ...parente, position: positions.get(parente.id) }, { ...idee, position: positions.get(idee.id) });
  return { axe, sens: principal(ici, axe) < principal(la, axe) ? -1 : 1 };
}

// Espace (de bord à bord, dans le sens de la branche) entre une idée parente et une
// idée enfant décalée de « dt » dans l'autre sens. Sur le côté, c'est toujours le même.
// Autour, les idées sont sur un arc de cercle de rayon « r » : plus une idée est
// décalée, plus elle se rapproche, et toutes sont à la même distance.
function ecartPrincipal(dt, disposition, r, d) {
  if (disposition === "cote") return d.principal;
  return Math.max(d.minimum, Math.sqrt(Math.max(0, r * r - dt * dt)) - d.reference);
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
// « largeur ». Renvoie la position (coin en haut à gauche). Mapam range ensuite
// les idées voisines (voir main.js) : cette place sert surtout à dire où, parmi
// ses voisines, la nouvelle idée doit aller.
export function placeLibre(carte, parente, largeur = LARGEUR_REFERENCE) {
  const positions = new Map(carte.idees.map((i) => [i.id, i.position]));
  const largeurs = new Map(carte.idees.map((i) => [i.id, largeurDe(i)]));
  const cachees = idsCachees(carte);
  const occupes = carte.idees
    .filter((i) => !cachees.has(i.id))
    .map((i) => ({ x: i.position.x, y: i.position.y, largeur: largeurs.get(i.id) }));
  const marge = distances(carte, "h").transverse;
  const libre = (p) => !occupes.some((o) => seChevauchent({ ...p, largeur }, o, marge));
  const enfants = carte.idees.filter((i) => i.parente === parente.id);
  const lp = largeurs.get(parente.id);
  const c = centre(parente.position, lp);

  if (parente.parente === null && dispositionDe(parente) === "autour") {
    // Autour de l'idée centrale : dans le plus grand espace vide entre ses idées enfants
    // (la première va à droite), puis de plus en plus loin tant que la place est prise.
    const angles = enfants.map((e) => angle(centre(e.position, largeurs.get(e.id)), c)).sort((a, b) => a - b);
    let choisi = Math.PI / 2;
    if (angles.length > 0) {
      let plusGrand = -1;
      angles.forEach((a, k) => {
        const suivant = k + 1 < angles.length ? angles[k + 1] : angles[0] + 2 * Math.PI;
        if (suivant - a > plusGrand + 1e-9) {
          plusGrand = suivant - a;
          choisi = (a + (suivant - a) / 2) % (2 * Math.PI);
        }
      });
    }
    const dx = Math.sin(choisi);
    const dy = -Math.cos(choisi);
    for (let cran = 1; cran < 40; cran++) {
      // Assez loin pour que les bords ne se touchent pas, puis un cran plus loin à chaque essai.
      const distance = (Math.abs(dx) * (lp + largeur)) / 2 + Math.abs(dy) * HAUTEUR_IDEE + cran * 40;
      const essai = coin({ x: c.x + dx * distance, y: c.y + dy * distance }, largeur);
      if (libre(essai)) return essai;
    }
  }

  // Ailleurs : dans la direction où pousse la descendance de l'idée parente.
  const { axe, sens } =
    parente.parente === null
      ? { axe: "h", sens: 1 }
      : directionDe(parente, carte.idees.find((i) => i.id === parente.parente), positions, largeurs);
  const d = distances(carte, axe);
  const pc = principal(c, axe) + sens * (taillePrincipale(lp, axe) / 2 + d.principal + taillePrincipale(largeur, axe) / 2);
  const pas = tailleTransverse(largeur, axe) + d.transverse;
  // Après la dernière idée voisine, puis plus loin tant que c'est occupé.
  let t =
    enfants.length === 0
      ? transverse(c, axe)
      : Math.max(...enfants.map((e) => transverse(centre(e.position, largeurs.get(e.id)), axe))) + pas;
  for (let essai = 0; essai < 200 && !libre(coin(point(pc, t, axe), largeur)); essai++) t += pas;
  return coin(point(pc, t, axe), largeur);
}

// ---------------------------------------------------------------------------
// Réharmoniser : replacer proprement toute la descendance d'une idée
// ---------------------------------------------------------------------------

// Tout ce dont on a besoin pendant un rangement.
function preparer(carte) {
  return {
    carte,
    positions: new Map(carte.idees.map((i) => [i.id, i.position])),
    largeurs: new Map(carte.idees.map((i) => [i.id, largeurDe(i)])),
    axes: new Map(), // l'axe de chaque idée rangée
    bandes: new Map(),
    cachees: idsCachees(carte),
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

// Largeur (dans le sens transverse) de la « bande » qu'occupe une idée avec toute
// sa descendance. Les bandes de deux idées voisines ne se recouvrent jamais : c'est
// ce qui garantit qu'aucune idée n'en chevauche une autre après rangement.
function bande(r, idee, axe) {
  const cle = `${idee.id}|${axe}`;
  if (!r.bandes.has(cle)) {
    r.bandes.set(cle, Math.max(tailleTransverse(r.largeurs.get(idee.id), axe), pile(r, enfantsDe(r, idee), axe)));
  }
  return r.bandes.get(cle);
}

// Largeur d'une pile d'idées voisines, chacune avec sa bande, séparées par l'écart.
function pile(r, idees, axe) {
  if (idees.length === 0) return 0;
  const d = distances(r.carte, axe);
  return idees.reduce((somme, i) => somme + bande(r, i, axe), 0) + d.transverse * (idees.length - 1);
}

// Angle d'un point vu depuis le centre « c », en partant du haut et en tournant
// dans le sens des aiguilles d'une montre (de 0 à 2π).
function angle(p, c) {
  const a = Math.atan2(p.x - c.x, -(p.y - c.y));
  return a < 0 ? a + 2 * Math.PI : a;
}

// Combien d'idées enfants de l'idée centrale vont de chaque côté.
// 1 : à droite ; 2 : à droite et à gauche ; 3 : + en haut ; 4 : une par côté ; puis
// on recommence (les côtés droit et gauche reçoivent les idées en plus en premier).
function nombresParCote(n) {
  const base = Math.floor(n / 4);
  const reste = n % 4;
  return { haut: base + (reste >= 3 ? 1 : 0), droite: base + (reste >= 1 ? 1 : 0), bas: base, gauche: base + (reste >= 2 ? 1 : 0) };
}

// Partage les idées enfants de l'idée centrale entre ses quatre côtés, en gardant
// l'ordre dans lequel on les voit en faisant le tour de la carte (en partant du
// coin en haut à gauche, dans le sens des aiguilles d'une montre).
// Renvoie { haut, droite, bas, gauche }, chaque côté rangé de gauche à droite
// (en haut et en bas) ou de haut en bas (à droite et à gauche).
function repartirSurQuatreCotes(r, enfants, c) {
  const depart = (p) => (angle(p, c) + Math.PI / 4) % (2 * Math.PI);
  const tour = [...enfants].sort(
    (a, b) =>
      depart(centre(r.positions.get(a.id), r.largeurs.get(a.id))) -
      depart(centre(r.positions.get(b.id), r.largeurs.get(b.id))),
  );
  const n = nombresParCote(tour.length);
  let k = 0;
  const prendre = (combien) => tour.slice(k, (k += combien));
  const haut = prendre(n.haut);
  const droite = prendre(n.droite);
  const bas = prendre(n.bas).reverse();
  const gauche = prendre(n.gauche).reverse();
  return { haut, droite, bas, gauche };
}

// Place les idées d'une pile d'un côté de l'idée parente, puis, une par une,
// leur propre descendance (qui pousse dans la même direction).
function placerPile(r, parente, idees, axe, sens, disposition) {
  if (idees.length === 0) return;
  const d = distances(r.carte, axe);
  const lp = r.largeurs.get(parente.id);
  const c = centre(r.positions.get(parente.id), lp);
  let debut = transverse(c, axe) - pile(r, idees, axe) / 2;
  const decalages = idees.map((i) => {
    const b = bande(r, i, axe);
    const dt = debut + b / 2 - transverse(c, axe);
    debut += b + d.transverse;
    return dt;
  });
  // Le rayon de l'arc : juste assez grand pour que les idées des bouts gardent
  // l'écart minimal, et jamais plus court que sur le côté.
  const rayon = Math.max(
    d.reference + d.principal,
    Math.hypot(d.reference + d.minimum, Math.max(...decalages.map(Math.abs))),
  );
  idees.forEach((idee, n) => {
    const dt = decalages[n];
    const lc = r.largeurs.get(idee.id);
    const ecart = ecartPrincipal(dt, disposition, rayon, d);
    const pc = principal(c, axe) + sens * (taillePrincipale(lp, axe) / 2 + ecart + taillePrincipale(lc, axe) / 2);
    const avant = r.positions.get(idee.id);
    const apres = coin(point(pc, transverse(c, axe) + dt, axe), lc);
    r.positions.set(idee.id, apres);
    r.axes.set(idee.id, axe);
    // Les idées cachées sous une idée pliée la suivent sans changer de forme.
    if (idee.pliee) deplacerDescendance(r, idee, apres.x - avant.x, apres.y - avant.y);
  });
  for (const idee of idees) placerDescendance(r, idee, axe, sens);
}

// Le plus petit rectangle qui contient les idées visibles d'un côté de l'idée centrale
// (avec leur descendance), ou null s'il est vide.
function boiteDuCote(r, idees) {
  let boite = null;
  for (const idee of idees) {
    for (const id of idsDescendance(r.carte, idee.id)) {
      if (r.cachees.has(id)) continue;
      const p = r.positions.get(id);
      const x2 = p.x + r.largeurs.get(id);
      const y2 = p.y + HAUTEUR_IDEE;
      boite = boite
        ? { x1: Math.min(boite.x1, p.x), y1: Math.min(boite.y1, p.y), x2: Math.max(boite.x2, x2), y2: Math.max(boite.y2, y2) }
        : { x1: p.x, y1: p.y, x2, y2 };
    }
  }
  return boite;
}

// Aux coins de la carte, les idées du haut (ou du bas) peuvent empiéter sur celles
// de droite ou de gauche : on éloigne alors tout le côté du haut vers le haut
// (ou celui du bas vers le bas), juste assez pour faire de la place.
function degagerLesCoins(r, cotes) {
  const marge = distances(r.carte, "v").principal;
  for (const [cote, sens] of [["haut", -1], ["bas", 1]]) {
    if (cotes[cote].length === 0) continue;
    for (const voisin of ["droite", "gauche"]) {
      const a = boiteDuCote(r, cotes[cote]);
      const b = boiteDuCote(r, cotes[voisin]);
      if (!a || !b) continue;
      const seTouchent = a.x1 < b.x2 + marge && b.x1 < a.x2 + marge && a.y1 < b.y2 + marge && b.y1 < a.y2 + marge;
      if (!seTouchent) continue;
      const dy = sens < 0 ? b.y1 - marge - a.y2 : b.y2 + marge - a.y1;
      for (const idee of cotes[cote]) {
        const p = r.positions.get(idee.id);
        r.positions.set(idee.id, { x: p.x, y: p.y + dy });
        deplacerDescendance(r, idee, 0, dy);
      }
    }
  }
}

// Replace les idées enfants d'une idée (qui, elle, ne bouge pas), puis leur descendance.
// « axe » et « sens » disent dans quelle direction pousse la descendance de l'idée.
function placerDescendance(r, idee, axe, sens) {
  const enfants = enfantsDe(r, idee);
  if (enfants.length === 0) return;
  const disposition = dispositionDe(idee);
  if (idee.parente === null) {
    if (disposition === "autour") {
      const c = centre(r.positions.get(idee.id), r.largeurs.get(idee.id));
      const cotes = repartirSurQuatreCotes(r, enfants, c);
      placerPile(r, idee, cotes.haut, "v", -1, "cote");
      placerPile(r, idee, cotes.droite, "h", 1, "autour");
      placerPile(r, idee, cotes.bas, "v", 1, "cote");
      placerPile(r, idee, cotes.gauche, "h", -1, "autour");
      degagerLesCoins(r, cotes);
      return;
    }
    axe = "h";
    sens = 1;
  }
  // On garde l'ordre dans lequel on voit les idées (de haut en bas, ou de gauche à droite).
  const ordre = (i) => transverse(centre(r.positions.get(i.id), r.largeurs.get(i.id)), axe);
  const rangees = [...enfants].sort((a, b) => ordre(a) - ordre(b));
  placerPile(r, idee, rangees, axe, sens, disposition);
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
  if (idee.parente === null) placerDescendance(r, idee, "h", 1);
  else {
    const { axe, sens } = directionDe(idee, carte.idees.find((i) => i.id === idee.parente), r.positions, r.largeurs);
    placerDescendance(r, idee, axe, sens);
  }
  const change = carte.idees.some((i) => {
    const p = r.positions.get(i.id);
    return p.x !== i.position.x || p.y !== i.position.y || (r.axes.has(i.id) && r.axes.get(i.id) !== i.axe);
  });
  if (!change) return carte;
  return {
    ...carte,
    modifieeLe: new Date().toISOString(),
    idees: carte.idees.map((i) => {
      const rangee = { ...i, position: r.positions.get(i.id) };
      if (r.axes.has(i.id)) rangee.axe = r.axes.get(i.id);
      return rangee;
    }),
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

// L'axe dans lequel sont rangées les idées enfants d'une idée qui n'est pas « autour » du centre.
function axeDesEnfants(carte, parente, r) {
  if (parente.parente === null) return "h";
  return directionDe(parente, carte.idees.find((i) => i.id === parente.parente), r.positions, r.largeurs).axe;
}

// Fait monter (sens = -1) ou descendre (sens = +1) une idée d'un cran parmi ses
// idées voisines du même côté (dans une rangée en haut ou en bas, « monter » veut
// dire aller à gauche), puis réharmonise les branches de son idée parente.
// Au bout de sa colonne (ou de sa rangée), rien ne change. Renvoie une nouvelle carte.
export function deplacerParmiVoisines(carte, id, sens) {
  const idee = carte.idees.find((i) => i.id === id);
  if (!idee) throw new Error(`Aucune idée ne porte l'identifiant « ${id} ».`);
  if (idee.parente === null) return carte; // l'idée centrale n'a pas de voisines
  const r = preparer(carte);
  const parente = carte.idees.find((i) => i.id === idee.parente);
  const voisines = enfantsDe(r, parente);
  const c = centre(r.positions.get(parente.id), r.largeurs.get(parente.id));
  const autourDuCentre = parente.parente === null && dispositionDe(parente) === "autour";

  // Les idées voisines du même côté, dans l'ordre où on les voit.
  let cotes = null;
  let colonne;
  if (autourDuCentre) {
    cotes = repartirSurQuatreCotes(r, voisines, c);
    colonne = Object.values(cotes).find((cote) => cote.some((i) => i.id === id));
  } else {
    const axe = axeDesEnfants(carte, parente, r);
    const ordre = (i) => transverse(centre(r.positions.get(i.id), r.largeurs.get(i.id)), axe);
    colonne = [...voisines].sort((a, b) => ordre(a) - ordre(b));
  }
  const rang = colonne.findIndex((i) => i.id === id);
  const cible = rang + sens;
  if (cible < 0 || cible >= colonne.length) return carte;
  const nouvelle = [...colonne];
  [nouvelle[rang], nouvelle[cible]] = [nouvelle[cible], nouvelle[rang]];

  // On pose les idées dans le nouvel ordre (des positions provisoires qui ne
  // servent qu'à dire l'ordre), puis on réharmonise pour les placer pour de bon.
  const provisoires = new Map();
  if (autourDuCentre) {
    // On refait le tour de la carte dans l'ordre voulu, en partant du coin en haut à gauche.
    const choisir = (cote) => (cote === colonne ? nouvelle : cote);
    const tour = [
      ...choisir(cotes.haut),
      ...choisir(cotes.droite),
      ...[...choisir(cotes.bas)].reverse(),
      ...[...choisir(cotes.gauche)].reverse(),
    ];
    tour.forEach((i, k) => {
      const a = -Math.PI / 4 + ((k + 0.5) / tour.length) * 2 * Math.PI;
      provisoires.set(i.id, coin({ x: c.x + 1000 * Math.sin(a), y: c.y - 1000 * Math.cos(a) }, r.largeurs.get(i.id)));
    });
  } else {
    // Même côté, seule la place dans la colonne (ou la rangée) change.
    const axe = axeDesEnfants(carte, parente, r);
    nouvelle.forEach((i, k) => {
      const p = r.positions.get(i.id);
      provisoires.set(i.id, axe === "h" ? { x: p.x, y: c.y + k * 1000 } : { x: c.x + k * 1000, y: p.y });
    });
  }
  // Les idées cachées sous une idée pliée la suivent.
  const nouvellesPositions = new Map();
  for (const [idBouge, position] of provisoires) {
    const i = carte.idees.find((x) => x.id === idBouge);
    nouvellesPositions.set(i.id, position);
    if (i.pliee) {
      for (const cachee of idsDescendance(carte, i.id)) {
        if (cachee === i.id) continue;
        const ancienne = r.positions.get(cachee);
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
