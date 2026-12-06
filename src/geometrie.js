// La géométrie des idées : la taille de chaque idée à l'écran et son texte découpé en lignes.
// La largeur d'une idée s'adapte à son texte, entre un minimum et un maximum ;
// au-delà du maximum, le texte passe sur deux lignes.
// Ce fichier ne touche pas à l'écran : on peut le tester tout seul.

export const HAUTEUR_IDEE = 48;
// Largeur « de référence » d'une idée : sert à régler les distances entre idées.
export const LARGEUR_REFERENCE = 160;

const LIMITES = {
  idee: { min: 96, max: 240 },
  centrale: { min: 140, max: 280 },
};
const MARGE_TEXTE = 16; // espace entre le texte et le bord, à gauche et à droite
const PLACE_SIGNE = 14; // place d'un petit signe (note, lien) en bas à droite

// Mesure la largeur d'un texte en pixels. Par défaut, c'est une estimation
// (environ la largeur moyenne d'une lettre de la police) ; dans le navigateur,
// main.js la remplace par une vraie mesure avec definirMesure.
let mesure = (texte, estCentrale) => [...decouperEnSymboles(texte)].length * (estCentrale ? 9.6 : 8.2);
const memoire = new Map();

export function definirMesure(fonction) {
  mesure = fonction;
  memoire.clear();
}

function* decouperEnSymboles(texte) {
  for (const { segment } of new Intl.Segmenter("fr", { granularity: "grapheme" }).segment(texte)) yield segment;
}

// Le texte affiché sur une idée : son icône (s'il y en a une) puis son texte.
function texteAffiche(idee) {
  return idee.icone ? `${idee.icone} ${idee.texte}` : idee.texte;
}

// Coupe un texte trop long pour qu'il tienne dans « max » pixels, en finissant par « … ».
function raccourcir(texte, max, estCentrale) {
  const symboles = [...decouperEnSymboles(texte)];
  while (symboles.length > 1 && mesure(symboles.join("") + "…", estCentrale) > max) symboles.pop();
  return symboles.join("").trimEnd() + "…";
}

// Renvoie { largeur, lignes } : la largeur de l'idée et son texte en une ou deux lignes.
export function formeDe(idee) {
  const estCentrale = idee.parente === null;
  const signes = (idee.note ? 1 : 0) + (idee.lien ? 1 : 0);
  const texte = texteAffiche(idee);
  const cle = `${estCentrale}|${signes}|${texte}`;
  if (memoire.has(cle)) return memoire.get(cle);

  const { min, max } = estCentrale ? LIMITES.centrale : LIMITES.idee;
  const marges = 2 * MARGE_TEXTE + signes * PLACE_SIGNE;
  const surUneLigne = mesure(texte, estCentrale);
  let forme;
  if (surUneLigne + marges <= max) {
    forme = { largeur: Math.round(Math.max(min, surUneLigne + marges)), lignes: [texte] };
  } else {
    // Deux lignes au plus, coupées entre les mots.
    const place = max - marges;
    const mots = texte.split(/\s+/).filter(Boolean);
    const lignes = [];
    let ligne = "";
    for (const mot of mots) {
      const essai = ligne ? `${ligne} ${mot}` : mot;
      if (ligne === "" || mesure(essai, estCentrale) <= place) ligne = essai;
      else {
        lignes.push(ligne);
        ligne = mot;
      }
    }
    if (ligne) lignes.push(ligne);
    const gardees = lignes.slice(0, 2).map((l) => (mesure(l, estCentrale) > place ? raccourcir(l, place, estCentrale) : l));
    if (lignes.length > 2 && !gardees[1].endsWith("…")) gardees[1] = raccourcir(gardees[1] + " …", place, estCentrale);
    forme = { largeur: max, lignes: gardees };
  }
  memoire.set(cle, forme);
  return forme;
}

export function largeurDe(idee) {
  return formeDe(idee).largeur;
}

// Le rectangle d'une idée : { x, y, largeur, hauteur } (x, y = coin en haut à gauche).
export function rectangleDe(idee) {
  return { x: idee.position.x, y: idee.position.y, largeur: largeurDe(idee), hauteur: HAUTEUR_IDEE };
}

// Le centre d'une idée.
export function centreDe(idee) {
  return { x: idee.position.x + largeurDe(idee) / 2, y: idee.position.y + HAUTEUR_IDEE / 2 };
}

// Quand la largeur d'une idée change (nouveau texte, nouvelle icône…), on garde fixe
// le bord tourné vers son idée parente, pour que l'idée ne recouvre pas sa branche.
// L'idée centrale, elle, garde son centre. Renvoie la position corrigée de « apres ».
export function positionApresChangement(avant, apres, parente) {
  const ecart = largeurDe(apres) - largeurDe(avant);
  if (ecart === 0) return apres.position;
  let dx = 0;
  if (!parente) dx = -ecart / 2;
  else if (centreDe(avant).x < centreDe(parente).x) dx = -ecart; // à gauche : on garde le bord droit
  return { x: Math.round(apres.position.x + dx), y: apres.position.y };
}

// La forme d'une branche : une courbe douce (courbe de Bézier) qui part du bord de
// l'idée parente tourné vers l'idée enfant, et arrive sur le bord de l'idée enfant
// tourné vers l'idée parente. Si l'idée enfant est surtout à côté, la branche part
// du bord droit ou gauche ; si elle est surtout au-dessus ou en dessous, du bord
// du haut ou du bas. Renvoie 4 points : départ, deux points de contrôle, arrivée.
export function pointsBranche(parente, enfant) {
  const a = centreDe(parente);
  const b = centreDe(enfant);
  const la = largeurDe(parente);
  const lb = largeurDe(enfant);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (axeDe(parente, enfant) === "h") {
    const s = Math.sign(dx);
    const x1 = a.x + (s * la) / 2;
    const x2 = b.x - (s * lb) / 2;
    const milieu = (x1 + x2) / 2;
    return [{ x: x1, y: a.y }, { x: milieu, y: a.y }, { x: milieu, y: b.y }, { x: x2, y: b.y }];
  }
  const s = Math.sign(dy) || 1;
  const y1 = a.y + (s * HAUTEUR_IDEE) / 2;
  const y2 = b.y - (s * HAUTEUR_IDEE) / 2;
  const milieu = (y1 + y2) / 2;
  return [{ x: a.x, y: y1 }, { x: a.x, y: milieu }, { x: b.x, y: milieu }, { x: b.x, y: y2 }];
}

// L'axe d'une branche : "h" si elle part sur le côté de l'idée parente, "v" si elle
// part du haut ou du bas. Une idée rangée par Mapam a noté son axe ; sinon (idée
// déplacée à la main, ancienne carte), on regarde où se trouve l'idée enfant :
// à la verticale si elle est plus éloignée en hauteur qu'en largeur (de bord à bord).
export function axeDe(parente, enfant) {
  if (enfant.axe === "h" || enfant.axe === "v") return enfant.axe;
  const a = centreDe(parente);
  const b = centreDe(enfant);
  const ecartLargeur = Math.abs(b.x - a.x) - (largeurDe(parente) + largeurDe(enfant)) / 2;
  const ecartHauteur = Math.abs(b.y - a.y) - HAUTEUR_IDEE;
  return ecartHauteur > ecartLargeur ? "v" : "h";
}
