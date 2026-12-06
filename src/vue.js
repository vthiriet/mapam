// La vue : quelle partie de la carte on voit à l'écran, et à quel zoom.
//
// Une vue, c'est { x, y, echelle } :
//   - x et y : le point de la carte affiché dans le coin en haut à gauche de l'écran ;
//   - echelle : 1 = taille réelle, 2 = deux fois plus gros, 0.5 = deux fois plus petit.
// Ces fonctions ne touchent pas à l'écran : on peut les tester toutes seules.

import { HAUTEUR_IDEE, largeurDe } from "./geometrie.js";
import { idsCachees } from "./arbre.js";

export const ECHELLE_MIN = 0.25;
export const ECHELLE_MAX = 3;
const MARGE = 48; // espace laissé autour de la carte quand on la recentre

// Le plus petit rectangle qui contient toutes les idées de la carte.
export function bornesCarte(carte) {
  const cachees = idsCachees(carte);
  const visibles = carte.idees.filter((i) => !cachees.has(i.id));
  const xs = visibles.map((i) => i.position.x);
  const droites = visibles.map((i) => i.position.x + largeurDe(i));
  const ys = visibles.map((i) => i.position.y);
  const gauche = Math.min(...xs);
  const haut = Math.min(...ys);
  return {
    gauche,
    haut,
    largeur: Math.max(...droites) - gauche,
    hauteur: Math.max(...ys) + HAUTEUR_IDEE - haut,
  };
}

// La vue qui montre toute la carte, centrée, dans un écran de cette taille.
// On réduit si la carte est trop grande, mais on n'agrandit jamais au-delà de 1.
export function vueCentree(carte, largeurEcran, hauteurEcran) {
  const b = bornesCarte(carte);
  const echelle = Math.max(
    ECHELLE_MIN,
    Math.min(1, largeurEcran / (b.largeur + 2 * MARGE), hauteurEcran / (b.hauteur + 2 * MARGE)),
  );
  return {
    x: b.gauche + b.largeur / 2 - largeurEcran / echelle / 2,
    y: b.haut + b.hauteur / 2 - hauteurEcran / echelle / 2,
    echelle,
  };
}

// Convertit un point de l'écran (en pixels, depuis le coin de la zone de carte)
// en point de la carte.
export function ecranVersCarte(vue, point) {
  return { x: vue.x + point.x / vue.echelle, y: vue.y + point.y / vue.echelle };
}

// Zoome d'un facteur (2 = deux fois plus gros) en gardant immobile le point
// de l'écran indiqué (par exemple, celui sous la souris).
export function zoomer(vue, facteur, point) {
  const echelle = Math.min(ECHELLE_MAX, Math.max(ECHELLE_MIN, vue.echelle * facteur));
  const fixe = ecranVersCarte(vue, point);
  return { x: fixe.x - point.x / echelle, y: fixe.y - point.y / echelle, echelle };
}

// Fait glisser la vue d'un certain nombre de pixels d'écran.
export function glisser(vue, dx, dy) {
  return { ...vue, x: vue.x - dx / vue.echelle, y: vue.y - dy / vue.echelle };
}

// Fait glisser la vue juste ce qu'il faut pour qu'un rectangle de la carte
// ({ x, y, largeur, hauteur }) soit visible dans une partie de l'écran
// ({ gauche, haut, droite, bas }, en pixels). S'il est déjà visible, la vue ne bouge pas.
export function vueQuiMontre(vue, rectangle, zone) {
  const gauche = (rectangle.x - vue.x) * vue.echelle;
  const haut = (rectangle.y - vue.y) * vue.echelle;
  const droite = gauche + rectangle.largeur * vue.echelle;
  const bas = haut + rectangle.hauteur * vue.echelle;
  let dx = 0;
  let dy = 0;
  if (droite > zone.droite) dx = zone.droite - droite;
  if (gauche + dx < zone.gauche) dx = zone.gauche - gauche;
  if (bas > zone.bas) dy = zone.bas - bas;
  if (haut + dy < zone.haut) dy = zone.haut - haut;
  return dx === 0 && dy === 0 ? vue : glisser(vue, dx, dy);
}
