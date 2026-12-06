// L'affichage : dessine une carte dans un élément <svg> de la page.
// Il ne modifie jamais la carte : il montre ce qu'elle contient,
// et prévient main.js quand Valentin clique sur une idée.

import { HAUTEUR_IDEE, trouverIdee, reglagesDe, couleurAffichee, idsCachees, nombreCachees } from "./carte.js";
import { largeurDe, formeDe, centreDe } from "./geometrie.js";

const MARGE_POINTE = 6; // espace laissé entre la pointe d'une flèche et le bord de l'idée

const SVG = "http://www.w3.org/2000/svg";
const HAUTEUR_LIGNE = 18;

// Crée un élément SVG avec ses attributs, par exemple element("rect", { width: 10 }).
function element(nom, attributs = {}) {
  const el = document.createElementNS(SVG, nom);
  for (const [cle, valeur] of Object.entries(attributs)) {
    el.setAttribute(cle, valeur);
  }
  return el;
}

// Calcule le tracé d'une branche : une courbe douce qui part du bord de l'idée
// parente tourné vers l'idée enfant, et arrive sur le bord de l'idée enfant
// tourné vers l'idée parente. Si l'idée enfant est surtout à côté, la branche
// part du bord droit ou gauche ; si elle est surtout au-dessus ou en dessous,
// elle part du bord du haut ou du bas.
export function traceBranche(parente, enfant) {
  const a = centreDe(parente);
  const b = centreDe(enfant);
  const la = largeurDe(parente);
  const lb = largeurDe(enfant);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  // Les deux idées ne se recouvrent pas en largeur : la branche part sur le côté.
  if (Math.abs(dx) >= (la + lb) / 2) {
    const s = Math.sign(dx);
    const x1 = a.x + (s * la) / 2;
    const x2 = b.x - (s * lb) / 2;
    const milieu = (x1 + x2) / 2;
    return `M ${x1} ${a.y} C ${milieu} ${a.y}, ${milieu} ${b.y}, ${x2} ${b.y}`;
  }
  const s = Math.sign(dy) || 1;
  const y1 = a.y + (s * HAUTEUR_IDEE) / 2;
  const y2 = b.y - (s * HAUTEUR_IDEE) / 2;
  const milieu = (y1 + y2) / 2;
  return `M ${a.x} ${y1} C ${a.x} ${milieu}, ${b.x} ${milieu}, ${b.x} ${y2}`;
}

// Épaisseur d'une branche selon sa profondeur (1 = elle part de l'idée centrale).
// Si « affinees » est vrai, les branches s'affinent en s'éloignant du centre.
export function epaisseurBranche(profondeur, affinees) {
  if (!affinees) return 2.5;
  const epaisseurs = [3.5, 2.5, 1.8, 1.3];
  return epaisseurs[Math.min(profondeur, epaisseurs.length) - 1];
}

function dessinerBranche(parente, enfant, epaisseur) {
  return element("path", {
    class: "branche",
    d: traceBranche(parente, enfant),
    "stroke-width": epaisseur,
  });
}

// La profondeur d'une idée : 0 pour l'idée centrale, 1 pour ses enfants, etc.
function profondeurs(carte) {
  const resultat = new Map();
  const profondeur = (idee) => {
    if (!resultat.has(idee.id)) {
      resultat.set(idee.id, idee.parente === null ? 0 : profondeur(trouverIdee(carte, idee.parente)) + 1);
    }
    return resultat.get(idee.id);
  };
  carte.idees.forEach(profondeur);
  return resultat;
}

// --- Les relations ------------------------------------------------------------

// Point où la ligne qui part du centre d'une idée vers « cible » sort de son rectangle.
// « marge » écarte un peu ce point du bord.
function sortieDuRectangle(idee, cible, marge = 0) {
  const { x: cx, y: cy } = centreDe(idee);
  const largeur = largeurDe(idee);
  const dx = cible.x - cx;
  const dy = cible.y - cy;
  if (dx === 0 && dy === 0) return { x: cx, y: cy };
  // Combien de fois (dx, dy) faut-il pour atteindre le bord vertical ou horizontal ?
  const t = Math.min(
    dx === 0 ? Infinity : (largeur / 2 + marge) / Math.abs(dx),
    dy === 0 ? Infinity : (HAUTEUR_IDEE / 2 + marge) / Math.abs(dy),
  );
  return { x: cx + dx * t, y: cy + dy * t };
}

// Calcule le tracé d'une relation : une courbe légèrement bombée (pour ne pas
// la confondre avec une branche) du bord de l'idée d'origine au bord de l'idée
// de destination. Renvoie le chemin SVG « d » et le milieu de la courbe (pour le libellé).
export function geometrieRelation(origine, destination) {
  const a = centreDe(origine);
  const b = centreDe(destination);
  const longueur = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  // Point de contrôle : au milieu, décalé sur le côté de 15 % de la longueur.
  const bombe = longueur * 0.15;
  const controle = {
    x: (a.x + b.x) / 2 - ((b.y - a.y) / longueur) * bombe,
    y: (a.y + b.y) / 2 + ((b.x - a.x) / longueur) * bombe,
  };
  const debut = sortieDuRectangle(origine, controle, 2);
  const fin = sortieDuRectangle(destination, controle, MARGE_POINTE);
  const milieu = {
    x: 0.25 * debut.x + 0.5 * controle.x + 0.25 * fin.x,
    y: 0.25 * debut.y + 0.5 * controle.y + 0.25 * fin.y,
  };
  const arrondi = (n) => Math.round(n * 10) / 10;
  return {
    d: `M ${arrondi(debut.x)} ${arrondi(debut.y)} Q ${arrondi(controle.x)} ${arrondi(controle.y)}, ${arrondi(fin.x)} ${arrondi(fin.y)}`,
    milieu,
  };
}

// Dessine une relation : une flèche en pointillés, avec son libellé au milieu.
// Renvoie la flèche et, à part, son libellé (ou null) : le libellé est posé
// au-dessus des idées pour rester lisible même quand les idées sont proches.
function dessinerRelation(carte, relation, estSelectionnee, surClic) {
  const origine = trouverIdee(carte, relation.origine);
  const destination = trouverIdee(carte, relation.destination);
  const { d, milieu } = geometrieRelation(origine, destination);
  const groupe = element("g", {
    class: estSelectionnee ? "relation relation-selectionnee" : "relation",
    tabindex: "0",
    role: "button",
    "aria-label": `Relation de « ${origine.texte} » vers « ${destination.texte} »${
      relation.libelle ? ` : ${relation.libelle}` : ""
    }`,
    "aria-pressed": String(estSelectionnee),
  });
  // Une ligne large et invisible sous la flèche, pour qu'elle soit facile à attraper.
  groupe.append(
    element("path", { class: "relation-zone", d }),
    element("path", { class: "relation-trait", d, "marker-end": estSelectionnee ? "url(#pointe-selection)" : "url(#pointe)" }),
  );
  let etiquette = null;
  if (relation.libelle) {
    etiquette = element("g", {
      class: estSelectionnee ? "relation-libelle libelle-selectionne" : "relation-libelle",
      "aria-hidden": "true", // la flèche annonce déjà son libellé
    });
    etiquette.dataset.relation = relation.id;
    const fond = element("rect", { rx: 6, height: 22 });
    const texte = element("text", {
      x: milieu.x,
      y: milieu.y,
      "text-anchor": "middle",
      "dominant-baseline": "central",
    });
    texte.textContent = relation.libelle.length > 30 ? relation.libelle.slice(0, 29) + "…" : relation.libelle;
    etiquette.append(fond, texte);
    etiquette.dataset.largeurTexte = String(texte.textContent.length * 7 + 14); // estimation, corrigée après coup
  }
  groupe.dataset.relation = relation.id;
  groupe.addEventListener("focus", () => surClic(relation.id, { focus: true }));
  return { groupe, etiquette };
}

// Une fois le texte dans la page, on connaît sa vraie largeur : on ajuste le fond du libellé.
function ajusterFondsDesLibelles(svg) {
  for (const etiquette of svg.querySelectorAll(".relation-libelle")) {
    const texte = etiquette.querySelector("text");
    const fond = etiquette.querySelector("rect");
    let largeur = Number(etiquette.dataset.largeurTexte);
    try {
      const mesure = texte.getComputedTextLength();
      if (mesure > 0) largeur = mesure + 14;
    } catch {
      // le navigateur ne sait pas mesurer : on garde l'estimation
    }
    fond.setAttribute("width", largeur);
    fond.setAttribute("x", Number(texte.getAttribute("x")) - largeur / 2);
    fond.setAttribute("y", Number(texte.getAttribute("y")) - 11);
  }
}

// La forme de la pointe des flèches, définie une fois pour toutes les relations.
function definitions() {
  const defs = element("defs");
  const marqueur = element("marker", {
    id: "pointe",
    viewBox: "0 0 10 10",
    refX: "8",
    refY: "5",
    markerWidth: "7",
    markerHeight: "7",
    orient: "auto",
    markerUnits: "strokeWidth",
  });
  marqueur.append(element("path", { class: "pointe", d: "M 0 0 L 10 5 L 0 10 z" }));
  const marqueurSelection = marqueur.cloneNode(true);
  marqueurSelection.setAttribute("id", "pointe-selection");
  marqueurSelection.querySelector("path").setAttribute("class", "pointe pointe-selection");
  defs.append(marqueur, marqueurSelection);
  return defs;
}

// Dessine un petit signe de 10 × 10 pixels : une feuille (note) ou un maillon (lien).
function dessinerSigne(signe, x, y) {
  const dessins = {
    note: "M1 0h6l3 3v7H1z M3 5h5 M3 7.5h5",
    lien: "M4.5 5.5l1-1 M3.5 3.5l1.5-1.5a2 2 0 0 1 3 3L6.5 6.5 M6.5 6.5l-1.5 1.5a2 2 0 0 1-3-3L3.5 3.5",
  };
  const g = element("g", { class: "signe", transform: `translate(${x} ${y})`, "aria-hidden": "true" });
  g.append(element("path", { d: dessins[signe] }));
  return g;
}

// Dessine une idée : un rectangle aux coins arrondis avec son texte au milieu.
// « couleur » est la couleur affichée (la sienne ou celle de sa branche) ;
// « pliee » vaut { nombre, aGauche } si l'idée est pliée, sinon null.
function dessinerIdee(idee, estSelectionnee, surClic, couleur, pliee) {
  const estCentrale = idee.parente === null;
  const groupe = element("g", {
    class: [
      "idee",
      `idee-couleur-${couleur}`,
      estCentrale && "idee-centrale",
      estSelectionnee && "idee-selectionnee",
    ]
      .filter(Boolean)
      .join(" "),
    transform: `translate(${idee.position.x} ${idee.position.y})`,
    tabindex: "0", // permet d'atteindre l'idée avec la touche Tab
    role: "button",
    "aria-label": [
      idee.icone,
      idee.texte,
      idee.note && "(a une note)",
      idee.lien && "(a un lien)",
      pliee && `(pliée : ${pliee.nombre} idée${pliee.nombre > 1 ? "s" : ""} cachée${pliee.nombre > 1 ? "s" : ""})`,
    ]
      .filter(Boolean)
      .join(" "),
    "aria-pressed": String(estSelectionnee),
  });
  const { largeur, lignes } = formeDe(idee);
  const texte = element("text", {
    x: largeur / 2,
    y: HAUTEUR_IDEE / 2,
    "text-anchor": "middle",
    "dominant-baseline": "central",
  });
  // L'icône (un emoji), s'il y en a une, s'écrit devant le texte.
  lignes.forEach((contenu, n) => {
    const decalage = (n - (lignes.length - 1) / 2) * HAUTEUR_LIGNE;
    const morceau = element("tspan", { x: largeur / 2, y: HAUTEUR_IDEE / 2 + decalage });
    morceau.textContent = contenu;
    texte.append(morceau);
  });
  groupe.append(element("rect", { width: largeur, height: HAUTEUR_IDEE, rx: 12 }), texte);

  // Petits signes en bas à droite : l'idée a une note, un lien web.
  const signes = [idee.note && "note", idee.lien && "lien"].filter(Boolean);
  signes.forEach((signe, n) => {
    const x = largeur - 18 - (signes.length - 1 - n) * 14;
    groupe.append(dessinerSigne(signe, x, HAUTEUR_IDEE - 14));
  });
  // Une idée pliée porte une pastille « +3 » du côté extérieur : un clic la déplie.
  if (pliee) {
    const etiquette = `+${pliee.nombre}`;
    const largeurPastille = 16 + etiquette.length * 8;
    const x = pliee.aGauche ? -largeurPastille - 6 : largeur + 6;
    const pastille = element("g", { class: "pastille-pliee", "aria-hidden": "true" });
    pastille.dataset.plier = idee.id;
    const texte = element("text", {
      x: x + largeurPastille / 2,
      y: HAUTEUR_IDEE / 2,
      "text-anchor": "middle",
      "dominant-baseline": "central",
    });
    texte.textContent = etiquette;
    pastille.append(element("rect", { x, y: HAUTEUR_IDEE / 2 - 11, width: largeurPastille, height: 22, rx: 11 }), texte);
    groupe.append(pastille);
  }
  groupe.addEventListener("focus", () => surClic(idee.id, { focus: true }));
  return groupe;
}

// Point d'entrée : efface le dessin et redessine toute la carte.
// « vue » dit quelle partie de la carte montrer et à quel zoom (voir vue.js).
// « idSelectionnee » est l'idée ou la relation sélectionnée.
export function dessinerCarte(svg, carte, idSelectionnee, surClicIdee, vue, surClicRelation = () => {}) {
  // Si le clavier était sur la carte, on le remettra sur l'idée sélectionnée.
  const focusSurLaCarte = svg.contains(document.activeElement);
  svg.replaceChildren(definitions());

  // Les branches d'abord, pour qu'elles passent sous les idées.
  const branches = element("g", { class: "branches", "aria-hidden": "true" });
  const { branchesAffinees } = reglagesDe(carte);
  const niveaux = profondeurs(carte);
  // Les idées sous une idée pliée ne sont pas dessinées (ni leurs branches ni leurs relations).
  const cachees = idsCachees(carte);
  for (const idee of carte.idees) {
    if (idee.parente === null || cachees.has(idee.id)) continue;
    const parente = trouverIdee(carte, idee.parente);
    branches.append(dessinerBranche(parente, idee, epaisseurBranche(niveaux.get(idee.id), branchesAffinees)));
  }
  svg.append(branches);

  // Puis les flèches des relations, sous les idées : leurs pointes s'arrêtent au bord.
  const libelles = element("g", { class: "libelles" });
  for (const relation of carte.relations) {
    if (cachees.has(relation.origine) || cachees.has(relation.destination)) continue;
    const { groupe, etiquette } = dessinerRelation(carte, relation, relation.id === idSelectionnee, surClicRelation);
    svg.append(groupe);
    if (etiquette) libelles.append(etiquette);
    if (focusSurLaCarte && relation.id === idSelectionnee) groupe.focus({ preventScroll: true });
  }

  for (const idee of carte.idees) {
    if (cachees.has(idee.id)) continue;
    const parente = idee.parente === null ? null : trouverIdee(carte, idee.parente);
    const pliee = idee.pliee
      ? { nombre: nombreCachees(carte, idee.id), aGauche: Boolean(parente) && centreDe(idee).x < centreDe(parente).x }
      : null;
    const groupe = dessinerIdee(idee, idee.id === idSelectionnee, surClicIdee, couleurAffichee(carte, idee), pliee);
    groupe.dataset.id = idee.id;
    svg.append(groupe);
    if (focusSurLaCarte && idee.id === idSelectionnee) groupe.focus({ preventScroll: true });
  }

  svg.append(libelles); // les libellés, par-dessus tout le reste

  const largeur = svg.clientWidth / vue.echelle;
  const hauteur = svg.clientHeight / vue.echelle;
  svg.setAttribute("viewBox", `${vue.x} ${vue.y} ${largeur} ${hauteur}`);
  ajusterFondsDesLibelles(svg);
}

// Renvoie le rectangle d'une idée à l'écran (en pixels de la page),
// pour poser par-dessus le champ où l'on écrit son texte.
export function rectangleAEcran(svg, id) {
  const groupe = svg.querySelector(`[data-id="${id}"] rect`);
  return groupe ? groupe.getBoundingClientRect() : null;
}
