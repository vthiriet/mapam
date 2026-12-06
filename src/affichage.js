// L'affichage : dessine une carte dans un élément <svg> de la page.
// Il ne modifie jamais la carte : il montre ce qu'elle contient,
// et prévient main.js quand Valentin clique sur une idée.

import { LARGEUR_IDEE, HAUTEUR_IDEE, trouverIdee } from "./carte.js";

const SVG = "http://www.w3.org/2000/svg";
const MARGE = 48; // espace laissé autour de la carte, en pixels
const LONGUEUR_MAX_TEXTE = 18; // au-delà, le texte est coupé avec « … » (amélioré en tâche 3)

// Crée un élément SVG avec ses attributs, par exemple element("rect", { width: 10 }).
function element(nom, attributs = {}) {
  const el = document.createElementNS(SVG, nom);
  for (const [cle, valeur] of Object.entries(attributs)) {
    el.setAttribute(cle, valeur);
  }
  return el;
}

// Coupe un texte trop long pour tenir dans une idée.
function raccourcir(texte) {
  return texte.length > LONGUEUR_MAX_TEXTE
    ? texte.slice(0, LONGUEUR_MAX_TEXTE - 1) + "…"
    : texte;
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
  groupe.append(
    element("rect", { width: LARGEUR_IDEE, height: HAUTEUR_IDEE, rx: 12 }),
    Object.assign(
      element("text", {
        x: LARGEUR_IDEE / 2,
        y: HAUTEUR_IDEE / 2,
        "text-anchor": "middle",
        "dominant-baseline": "central",
      }),
      { textContent: raccourcir(idee.texte) },
    ),
  );
  groupe.addEventListener("click", () => surClic(idee.id));
  groupe.addEventListener("focus", () => surClic(idee.id));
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
  const idAvecFocus = document.activeElement?.dataset?.id;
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
    if (idee.id === idAvecFocus) groupe.focus({ preventScroll: true });
  }

  cadrer(svg, carte);
}
