// Repérer les chevauchements dans une carte, et les faire disparaître en
// réharmonisant un peu plus large à chaque fois.
//
// Il y a chevauchement quand deux idées se recouvrent, quand une branche
// traverse une idée qui n'est pas l'une de ses deux extrémités, ou quand
// deux branches se croisent. (Les relations, en pointillés, ne comptent pas :
// elles vont librement d'une idée à l'autre.)
// Ce fichier ne touche pas à l'écran : on peut le tester tout seul.

import { HAUTEUR_IDEE, largeurDe, pointsBranche } from "./geometrie.js";
import { idsCachees, idsDescendance } from "./arbre.js";
import { harmoniser } from "./disposition.js";

const MORCEAUX = 12; // une branche est vue comme une ligne brisée de 12 segments
const MARGE_IDEES = 4; // deux idées plus proches que ça se chevauchent

// Les points d'une courbe de Bézier (4 points) découpée en petits segments droits.
function ligneBrisee([p0, p1, p2, p3]) {
  const points = [];
  for (let k = 0; k <= MORCEAUX; k++) {
    const t = k / MORCEAUX;
    const u = 1 - t;
    points.push({
      x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
      y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y,
    });
  }
  return points;
}

// Le plus petit rectangle qui contient une liste de points.
function boite(points) {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  return { x1: Math.min(...xs), y1: Math.min(...ys), x2: Math.max(...xs), y2: Math.max(...ys) };
}

function boitesSeTouchent(a, b, marge = 0) {
  return a.x1 < b.x2 + marge && b.x1 < a.x2 + marge && a.y1 < b.y2 + marge && b.y1 < a.y2 + marge;
}

// De quel côté de la droite (a, b) se trouve le point c : positif, négatif ou 0.
function orientation(a, b, c) {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

// Vrai si les segments [a, b] et [c, d] se coupent vraiment (pas seulement en se touchant).
function segmentsSeCoupent(a, b, c, d) {
  const o1 = orientation(a, b, c);
  const o2 = orientation(a, b, d);
  const o3 = orientation(c, d, a);
  const o4 = orientation(c, d, b);
  return o1 * o2 < 0 && o3 * o4 < 0;
}

// Vrai si une ligne brisée passe à l'intérieur d'un rectangle.
function ligneDansRectangle(points, r) {
  const dedans = (p) => p.x > r.x1 && p.x < r.x2 && p.y > r.y1 && p.y < r.y2;
  if (points.some(dedans)) return true;
  const coins = [
    { x: r.x1, y: r.y1 },
    { x: r.x2, y: r.y1 },
    { x: r.x2, y: r.y2 },
    { x: r.x1, y: r.y2 },
  ];
  for (let k = 0; k < points.length - 1; k++) {
    for (let c = 0; c < 4; c++) {
      if (segmentsSeCoupent(points[k], points[k + 1], coins[c], coins[(c + 1) % 4])) return true;
    }
  }
  return false;
}

function lignesSeCroisent(a, b) {
  for (let i = 0; i < a.length - 1; i++) {
    for (let j = 0; j < b.length - 1; j++) {
      if (segmentsSeCoupent(a[i], a[i + 1], b[j], b[j + 1])) return true;
    }
  }
  return false;
}

// Vrai s'il y a au moins un chevauchement qui touche la « zone » (un ensemble
// d'identifiants d'idées) : une idée de la zone, ou une branche qui mène à une
// idée de la zone. Les idées cachées sous une idée pliée ne comptent pas.
export function aDesChevauchements(carte, zone) {
  const cachees = idsCachees(carte);
  const visibles = carte.idees.filter((i) => !cachees.has(i.id));
  const parId = new Map(visibles.map((i) => [i.id, i]));
  const idees = visibles.map((i) => ({
    id: i.id,
    dansZone: zone.has(i.id),
    r: { x1: i.position.x, y1: i.position.y, x2: i.position.x + largeurDe(i), y2: i.position.y + HAUTEUR_IDEE },
  }));
  const branches = visibles
    .filter((i) => i.parente !== null && parId.has(i.parente))
    .map((i) => {
      const points = ligneBrisee(pointsBranche(parId.get(i.parente), i));
      return { parente: i.parente, enfant: i.id, dansZone: zone.has(i.id), points, boite: boite(points) };
    });

  // Deux idées qui se recouvrent.
  for (let a = 0; a < idees.length; a++) {
    for (let b = a + 1; b < idees.length; b++) {
      if (!idees[a].dansZone && !idees[b].dansZone) continue;
      if (boitesSeTouchent(idees[a].r, idees[b].r, MARGE_IDEES)) return true;
    }
  }
  // Une branche qui traverse une idée qui n'est pas l'une de ses extrémités.
  for (const branche of branches) {
    for (const idee of idees) {
      if (!branche.dansZone && !idee.dansZone) continue;
      if (idee.id === branche.parente || idee.id === branche.enfant) continue;
      if (boitesSeTouchent(branche.boite, idee.r) && ligneDansRectangle(branche.points, idee.r)) return true;
    }
  }
  // Deux branches qui se croisent (celles qui partagent une idée se touchent forcément : on les laisse).
  for (let a = 0; a < branches.length; a++) {
    for (let b = a + 1; b < branches.length; b++) {
      const p = branches[a];
      const q = branches[b];
      if (!p.dansZone && !q.dansZone) continue;
      const extremites = new Set([p.parente, p.enfant]);
      if (extremites.has(q.parente) || extremites.has(q.enfant)) continue;
      if (boitesSeTouchent(p.boite, q.boite) && lignesSeCroisent(p.points, q.points)) return true;
    }
  }
  return false;
}

// Réharmonise la descendance de l'idée « id ». Si le résultat chevauche le reste
// de la carte, on réharmonise depuis son idée parente (ce qui décale ses voisines),
// puis depuis l'idée au-dessus, et ainsi de suite jusqu'à ce qu'il n'y ait plus de
// chevauchement, au pire depuis l'idée centrale. Renvoie une nouvelle carte.
export function harmoniserSansChevauchement(carte, id) {
  let resultat = harmoniser(carte, id);
  let courante = resultat.idees.find((i) => i.id === id);
  while (aDesChevauchements(resultat, idsDescendance(resultat, courante.id)) && courante.parente !== null) {
    courante = resultat.idees.find((i) => i.id === courante.parente);
    resultat = harmoniser(resultat, courante.id);
  }
  return resultat;
}
