// L'affichage : dessine une carte dans un élément <svg> de la page.
// Il ne modifie jamais la carte : il montre ce qu'elle contient,
// et prévient main.js quand Valentin clique sur une idée.

import { LARGEUR_IDEE, HAUTEUR_IDEE, trouverIdee } from "./carte.js";

const SVG = "http://www.w3.org/2000/svg";
const MARGE = 48; // espace laissé autour de la carte, en pixels
const CARACTERES_PAR_LIGNE = 18; // environ ce qui tient sur une ligne d'idée
const HAUTEUR_LIGNE = 18;

// Crée un élément SVG avec ses attributs, par exemple element("rect", { width: 10 }).
function element(nom, attributs = {}) {
  const el = document.createElementNS(SVG, nom);
  for (const [cle, valeur] of Object.entries(attributs)) {
    el.setAttribute(cle, valeur);
  }
  return el;
}

// Répartit un texte sur deux lignes au plus, en coupant entre les mots.
// S'il reste du texte après la deuxième ligne, elle se termine par « … ».
export function couperEnLignes(texte, max = CARACTERES_PAR_LIGNE) {
  const mots = texte.split(/\s+/).filter(Boolean);
  const lignes = [];
  let ligne = "";
  for (const mot of mots) {
    const essai = ligne ? `${ligne} ${mot}` : mot;
    if (essai.length <= max || ligne === "") {
      ligne = essai;
    } else {
      lignes.push(ligne);
      ligne = mot;
    }
  }
  if (ligne) lignes.push(ligne);
  const gardees = lignes.slice(0, 2).map((l) => (l.length > max ? l.slice(0, max - 1) + "…" : l));
  if (lignes.length > 2 && !gardees[1].endsWith("…")) {
    gardees[1] = gardees[1].slice(0, max - 1) + "…";
  }
  return gardees;
}

// Dessine une branche : une courbe douce du bord droit de l'idée parente
// au bord gauche de l'idée enfant.
function dessinerBranche(parente, enfant, estPresDuCentre) {
  const x1 = parente.position.x + LARGEUR_IDEE;
  const y1 = parente.position.y + HAUTEUR_IDEE / 2;
  const x2 = enfant.position.x;
  const y2 = enfant.position.y + HAUTEUR_IDEE / 2;
  const milieu = (x1 + x2) / 2;
  return element("path", {
    class: estPresDuCentre ? "branche branche-centrale" : "branche",
    d: `M ${x1} ${y1} C ${milieu} ${y1}, ${milieu} ${y2}, ${x2} ${y2}`,
  });
}

// Dessine une idée : un rectangle aux coins arrondis avec son texte au milieu.
function dessinerIdee(idee, estSelectionnee, surClic) {
  const estCentrale = idee.parente === null;
  const groupe = element("g", {
    class: ["idee", estCentrale && "idee-centrale", estSelectionnee && "idee-selectionnee"]
      .filter(Boolean)
      .join(" "),
    transform: `translate(${idee.position.x} ${idee.position.y})`,
    tabindex: "0", // permet d'atteindre l'idée avec la touche Tab
    role: "button",
    "aria-label": idee.texte,
    "aria-pressed": String(estSelectionnee),
  });
  const texte = element("text", {
    x: LARGEUR_IDEE / 2,
    y: HAUTEUR_IDEE / 2,
    "text-anchor": "middle",
    "dominant-baseline": "central",
  });
  const lignes = couperEnLignes(idee.texte);
  lignes.forEach((contenu, n) => {
    const decalage = (n - (lignes.length - 1) / 2) * HAUTEUR_LIGNE;
    const morceau = element("tspan", { x: LARGEUR_IDEE / 2, y: HAUTEUR_IDEE / 2 + decalage });
    morceau.textContent = contenu;
    texte.append(morceau);
  });
  groupe.append(element("rect", { width: LARGEUR_IDEE, height: HAUTEUR_IDEE, rx: 12 }), texte);
  groupe.addEventListener("click", () => surClic(idee.id));
  groupe.addEventListener("focus", () => surClic(idee.id));
  groupe.addEventListener("dblclick", () => surClic(idee.id, { ecrire: true }));
  return groupe;
}

// Règle la zone visible du dessin (le « viewBox ») pour que toute la carte soit
// visible et centrée, sans jamais l'agrandir au-delà de sa vraie taille.
function cadrer(svg, carte) {
  const xs = carte.idees.map((i) => i.position.x);
  const ys = carte.idees.map((i) => i.position.y);
  const gauche = Math.min(...xs) - MARGE;
  const haut = Math.min(...ys) - MARGE;
  const largeurCarte = Math.max(...xs) + LARGEUR_IDEE + MARGE - gauche;
  const hauteurCarte = Math.max(...ys) + HAUTEUR_IDEE + MARGE - haut;
  const largeur = Math.max(largeurCarte, svg.clientWidth);
  const hauteur = Math.max(hauteurCarte, svg.clientHeight);
  const x = gauche - (largeur - largeurCarte) / 2;
  const y = haut - (hauteur - hauteurCarte) / 2;
  svg.setAttribute("viewBox", `${x} ${y} ${largeur} ${hauteur}`);
}

// Point d'entrée : efface le dessin et redessine toute la carte.
export function dessinerCarte(svg, carte, idSelectionnee, surClicIdee) {
  // Si le clavier était sur la carte, on le remettra sur l'idée sélectionnée.
  const focusSurLaCarte = svg.contains(document.activeElement);
  svg.replaceChildren();

  // Les branches d'abord, pour qu'elles passent sous les idées.
  const branches = element("g", { class: "branches", "aria-hidden": "true" });
  for (const idee of carte.idees) {
    if (idee.parente === null) continue;
    const parente = trouverIdee(carte, idee.parente);
    branches.append(dessinerBranche(parente, idee, parente.parente === null));
  }
  svg.append(branches);

  for (const idee of carte.idees) {
    const groupe = dessinerIdee(idee, idee.id === idSelectionnee, surClicIdee);
    groupe.dataset.id = idee.id;
    svg.append(groupe);
    if (focusSurLaCarte && idee.id === idSelectionnee) groupe.focus({ preventScroll: true });
  }

  cadrer(svg, carte);
}

// Renvoie le rectangle d'une idée à l'écran (en pixels de la page),
// pour poser par-dessus le champ où l'on écrit son texte.
export function rectangleAEcran(svg, id) {
  const groupe = svg.querySelector(`[data-id="${id}"] rect`);
  return groupe ? groupe.getBoundingClientRect() : null;
}
