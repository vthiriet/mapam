// Le chef d'orchestre : passe de la bibliothèque à l'éditeur, garde la carte en cours,
// réagit aux clics et au clavier, et demande à l'affichage de redessiner.
// Après chaque changement, la carte est enregistrée dans le navigateur.
//
// L'adresse de la page dit quel écran montrer :
//   .../mapam/              → la bibliothèque
//   .../mapam/#carte=<id>   → l'éditeur, sur cette carte

import {
  HAUTEUR_IDEE,
  largeurDe,
  creerCarte,
  ideeCentrale,
  nomDeCarte,
  trouverIdee,
  ajouterIdeeEnfant,
  ajouterIdeeVoisine,
  modifierTexte,
  deplacerIdee,
  supprimerIdee,
  modifierCouleur,
  modifierIcone,
  modifierNote,
  modifierLien,
  trouverRelation,
  ajouterRelation,
  modifierLibelle,
  inverserRelation,
  supprimerRelation,
  reglagesDe,
  modifierReglage,
  modifierSuitBranche,
  plierIdee,
  idsCachees,
} from "./carte.js";
import { harmoniserTout, modifierDisposition, modifierEspacement, deplacerParmiVoisines } from "./disposition.js";
import { definirMesure } from "./geometrie.js";
import { harmoniserSansChevauchement } from "./chevauchements.js";
import { preparerPanneau, preparerPanneauRelation, montrerPanneau, effacerErreurLien } from "./panneau.js";
import { creerHistorique, ajouterEtat, annuler, retablir, peutAnnuler, peutRetablir } from "./historique.js";
import { vueCentree, zoomer, glisser, ecranVersCarte, vueQuiMontre } from "./vue.js";
import { dessinerCarte, rectangleAEcran } from "./affichage.js";
import { enregistrerCarte, lireCarte, listerCartes, supprimerCarte } from "./enregistrement.js";
import { dessinerBibliotheque } from "./bibliotheque.js";
import { versFichier, depuisFichier, nomDeFichier, carteAImporter } from "./fichier.js";

const svg = document.querySelector("#carte");
const zone = document.querySelector(".zone-carte");
const titre = document.querySelector("#nom-carte");
const boutonAjouter = document.querySelector("#ajouter-idee");
const champ = document.querySelector("#champ-texte");
const boutonAnnuler = document.querySelector("#annuler");
const boutonRetablir = document.querySelector("#retablir");
const ecranBibliotheque = document.querySelector("#bibliotheque");
const ecranEditeur = document.querySelector("#editeur");
const boutonRelier = document.querySelector("#relier");
const messageRelier = document.querySelector("#message-relier");

// La largeur d'une idée dépend de son texte : on le mesure vraiment, avec la police
// de Mapam, dans une toile invisible. Quand la police a fini de charger, on mesure à nouveau.
const toile = document.createElement("canvas").getContext("2d");
function mesurerTexte(texte, estCentrale) {
  toile.font = estCentrale ? '700 17px "Atkinson Hyperlegible"' : '15px "Atkinson Hyperlegible"';
  return toile.measureText(texte).width;
}
definirMesure(mesurerTexte);
Promise.all([
  document.fonts?.load('15px "Atkinson Hyperlegible"'),
  document.fonts?.load('700 17px "Atkinson Hyperlegible"'),
]).then(() => {
  definirMesure(mesurerTexte);
  if (!ecranEditeur.hidden && carte) afficher();
});

// L'état de l'écran : la carte affichée, l'idée sélectionnée,
// et l'idée dont on est en train d'écrire le texte (ou null).
// (Elles sont remplies par ouvrirCarte, quand on ouvre une carte.)
let carte = null;
let idSelectionnee = null;
let idEnEcriture = null;
// La relation sélectionnée (ou null). Quand elle existe, c'est elle que
// le panneau et la touche Suppr concernent, pas l'idée sélectionnée.
let idRelationSelectionnee = null;
// Vrai pendant qu'on choisit l'idée d'arrivée d'une nouvelle flèche.
let enReliant = false;
let vue = { x: 0, y: 0, echelle: 1 };
let historique = null; // pour Annuler et Rétablir

// Enregistre la carte, puis la redessine. À appeler après chaque changement.
// Chaque changement est aussi ajouté à l'historique.
function changer(nouvelleCarte) {
  if (nouvelleCarte !== carte) {
    carte = nouvelleCarte;
    historique = ajouterEtat(historique, carte);
    enregistrerCarte(localStorage, carte);
  }
}

// Après un changement qui touche l'arbre (ajout, suppression, texte…) : si le
// rangement automatique est activé, toute la carte se réharmonise.
function ranger(nouvelleCarte) {
  return reglagesDe(nouvelleCarte).rangementAuto ? harmoniserTout(nouvelleCarte) : nouvelleCarte;
}

// Après l'ajout d'une idée : rangement automatique de toute la carte s'il est activé.
// Sinon, on range seulement les idées voisines de la nouvelle idée autour de leur
// idée parente ; si elles chevauchent alors le reste de la carte, on décale de plus
// en plus loin pour faire de la place (voir chevauchements.js).
function rangerApresAjout(nouvelleCarte, idee) {
  if (reglagesDe(nouvelleCarte).rangementAuto) return harmoniserTout(nouvelleCarte);
  return harmoniserSansChevauchement(nouvelleCarte, idee.parente);
}

function afficher() {
  titre.textContent = nomDeCarte(carte);
  boutonAnnuler.disabled = !peutAnnuler(historique);
  boutonRetablir.disabled = !peutRetablir(historique);
  const relation = trouverRelation(carte, idRelationSelectionnee) ?? null;
  dessinerCarte(svg, carte, relation ? relation.id : idSelectionnee, surClicIdee, vue, surClicRelation);
  montrerPanneau(trouverIdee(carte, idSelectionnee), relation, carte);
  boutonRelier.setAttribute("aria-pressed", String(enReliant));
  messageRelier.hidden = !enReliant;
  svg.classList.toggle("en-reliant", enReliant);
  if (idEnEcriture) placerChamp();
}

function surClicIdee(id, options = {}) {
  // Pendant qu'on relie, passer sur une idée au clavier ne change pas la sélection :
  // c'est Entrée (ou un clic) qui choisit l'idée d'arrivée.
  if (enReliant && options.focus) return;
  if (idEnEcriture && id !== idEnEcriture) terminerEcriture();
  if (id !== idSelectionnee || idRelationSelectionnee) {
    idSelectionnee = id;
    idRelationSelectionnee = null;
    effacerErreurLien();
    afficher();
  }
  if (options.ecrire) commencerEcriture(id);
}

// --- Écrire dans une idée ---------------------------------------------------

// Pose le champ de saisie exactement par-dessus l'idée en cours d'écriture.
function placerChamp() {
  const r = rectangleAEcran(svg, idEnEcriture);
  if (!r) return;
  const z = zone.getBoundingClientRect();
  Object.assign(champ.style, {
    left: `${r.left - z.left}px`,
    top: `${r.top - z.top}px`,
    width: `${r.width}px`,
    height: `${r.height}px`,
  });
}

function commencerEcriture(id) {
  idEnEcriture = id;
  champ.value = trouverIdee(carte, id).texte;
  champ.hidden = false;
  placerChamp();
  champ.focus();
  champ.select(); // tout le texte est sélectionné : on peut le remplacer directement
}

// Enregistre le texte écrit et cache le champ.
function terminerEcriture() {
  if (!idEnEcriture) return;
  changer(ranger(modifierTexte(carte, idEnEcriture, champ.value)));
  idEnEcriture = null;
  champ.hidden = true;
  afficher();
  svg.querySelector(`[data-id="${idSelectionnee}"]`)?.focus({ preventScroll: true });
}

// --- Ajouter des idées ---------------------------------------------------------

// La partie de la carte qui n'est pas cachée par le panneau ni par le texte d'aide.
function zoneLibre() {
  const panneau = document.querySelector(".panneau");
  const place = panneau ? panneau.offsetWidth + 48 : 0;
  return { gauche: 16, haut: 16, droite: Math.max(200, svg.clientWidth - place), bas: svg.clientHeight - 72 };
}

// Si l'idée est cachée (hors de l'écran ou sous le panneau), la vue glisse pour la montrer.
function montrerIdee(id) {
  const idee = trouverIdee(carte, id);
  vue = vueQuiMontre(
    vue,
    { x: idee.position.x, y: idee.position.y, largeur: largeurDe(idee), hauteur: HAUTEUR_IDEE },
    zoneLibre(),
  );
}

function ajouterEnfantEtEcrire() {
  // Une idée pliée se déplie d'abord, pour qu'on voie la nouvelle idée à côté de ses voisines.
  const depart = plierIdee(carte, idSelectionnee, false);
  const resultat = ajouterIdeeEnfant(depart, idSelectionnee);
  changer(rangerApresAjout(resultat.carte, resultat.idee));
  idSelectionnee = resultat.idee.id;
  montrerIdee(resultat.idee.id);
  afficher();
  commencerEcriture(resultat.idee.id);
}

// Entrée ajoute une idée voisine ; sur l'idée centrale, qui n'a pas de voisine,
// on ajoute plutôt une idée enfant.
function ajouterVoisineEtEcrire() {
  if (trouverIdee(carte, idSelectionnee).parente === null) {
    ajouterEnfantEtEcrire();
    return;
  }
  const resultat = ajouterIdeeVoisine(carte, idSelectionnee);
  changer(rangerApresAjout(resultat.carte, resultat.idee));
  idSelectionnee = resultat.idee.id;
  montrerIdee(resultat.idee.id);
  afficher();
  commencerEcriture(resultat.idee.id);
}

boutonAjouter.addEventListener("click", ajouterEnfantEtEcrire);

// --- Supprimer, annuler, rétablir -------------------------------------------

// Supprime l'idée sélectionnée et sa descendance ; l'idée parente devient la sélection.
// Sur l'idée centrale, qui ne peut pas être supprimée, il ne se passe rien.
function supprimerSelection() {
  if (idRelationSelectionnee) {
    changer(supprimerRelation(carte, idRelationSelectionnee));
    idRelationSelectionnee = null;
    afficher();
    svg.querySelector(`[data-id="${idSelectionnee}"]`)?.focus({ preventScroll: true });
    return;
  }
  const idee = trouverIdee(carte, idSelectionnee);
  if (!idee || idee.parente === null) return;
  changer(ranger(supprimerIdee(carte, idee.id)));
  idSelectionnee = idee.parente;
  afficher();
}

// Si l'idée sélectionnée est cachée sous une idée pliée, on sélectionne
// à la place l'idée visible la plus proche au-dessus d'elle.
function selectionVisible() {
  const cachees = idsCachees(carte);
  while (cachees.has(idSelectionnee)) idSelectionnee = trouverIdee(carte, idSelectionnee).parente;
}

// Plie ou déplie une idée.
function basculerPliage(id) {
  if (idEnEcriture) terminerEcriture();
  const idee = trouverIdee(carte, id);
  changer(ranger(plierIdee(carte, id, !idee.pliee)));
  selectionVisible();
  afficher();
}

// Monte (-1) ou descend (+1) l'idée sélectionnée parmi ses voisines.
function deplacerSelection(sens) {
  if (idEnEcriture) terminerEcriture();
  const parente = trouverIdee(carte, idSelectionnee).parente;
  if (parente === null) return;
  changer(harmoniserSansChevauchement(deplacerParmiVoisines(carte, idSelectionnee, sens), parente));
  afficher();
}

// Remplace la carte par un état de l'historique (après Annuler ou Rétablir).
function revenirA(nouvelHistorique) {
  if (idEnEcriture) terminerEcriture();
  historique = nouvelHistorique;
  carte = historique.present;
  enregistrerCarte(localStorage, carte);
  if (!trouverIdee(carte, idSelectionnee)) idSelectionnee = ideeCentrale(carte).id;
  selectionVisible();
  if (!trouverRelation(carte, idRelationSelectionnee)) idRelationSelectionnee = null;
  afficher();
}

boutonAnnuler.addEventListener("click", () => revenirA(annuler(historique)));
boutonRetablir.addEventListener("click", () => revenirA(retablir(historique)));

// --- Les relations ----------------------------------------------------------

function surClicRelation(id) {
  if (enReliant) return;
  if (idEnEcriture) terminerEcriture();
  if (id !== idRelationSelectionnee) {
    idRelationSelectionnee = id;
    afficher();
  }
}

// Le bouton « Relier » (ou la touche R) : la flèche partira de l'idée sélectionnée,
// et Valentin choisit ensuite l'idée d'arrivée.
function commencerRelier() {
  if (idEnEcriture) terminerEcriture();
  idRelationSelectionnee = null;
  enReliant = true;
  afficher();
  svg.querySelector(`[data-id="${idSelectionnee}"]`)?.focus({ preventScroll: true });
}

function arreterRelier() {
  enReliant = false;
  afficher();
}

// Crée la flèche de l'idée sélectionnée vers l'idée « idArrivee », la sélectionne,
// et met le clavier dans le champ « Libellé » pour pouvoir l'écrire tout de suite.
function relierVers(idArrivee) {
  enReliant = false;
  if (idArrivee === idSelectionnee) {
    afficher(); // relier une idée à elle-même : on abandonne simplement
    return;
  }
  const resultat = ajouterRelation(carte, idSelectionnee, idArrivee);
  changer(resultat.carte);
  idRelationSelectionnee = resultat.relation.id;
  afficher();
  document.querySelector("#champ-libelle").focus();
}

boutonRelier.addEventListener("click", () => (enReliant ? arreterRelier() : commencerRelier()));

preparerPanneauRelation({
  surLibelle: (libelle) => {
    if (!idRelationSelectionnee) return;
    const nouvelle = modifierLibelle(carte, idRelationSelectionnee, libelle);
    if (nouvelle === carte) return; // rien n'a changé : inutile de redessiner
    changer(nouvelle);
    afficher();
  },
  surInverser: () => {
    changer(inverserRelation(carte, idRelationSelectionnee));
    afficher();
  },
  surSupprimer: () => supprimerSelection(),
});

// --- Le clavier -------------------------------------------------------------

// Dans le champ de saisie : Entrée ou Échap terminent, Tab termine et ajoute une idée enfant.
champ.addEventListener("keydown", (evenement) => {
  evenement.stopPropagation(); // ces touches ne doivent pas déclencher aussi les raccourcis de la carte
  if (evenement.key === "Enter" || evenement.key === "Escape") {
    evenement.preventDefault();
    terminerEcriture();
  } else if (evenement.key === "Tab" && !evenement.shiftKey) {
    evenement.preventDefault();
    terminerEcriture();
    ajouterEnfantEtEcrire();
  }
});
champ.addEventListener("blur", terminerEcriture);

// Hors du champ : les raccourcis agissent sur l'idée sélectionnée, seulement
// quand on est sur la carte (et pas, par exemple, sur le bouton).
document.addEventListener("keydown", (evenement) => {
  if (idEnEcriture || ecranEditeur.hidden) return;

  // Ctrl+Z (Cmd+Z sur Mac) annule ; Ctrl+Y ou Ctrl+Maj+Z rétablit.
  const ctrl = evenement.ctrlKey || evenement.metaKey;
  const touche = evenement.key.toLowerCase();
  if (ctrl && touche === "z" && !evenement.shiftKey) {
    evenement.preventDefault();
    revenirA(annuler(historique));
    return;
  }
  if (ctrl && (touche === "y" || (touche === "z" && evenement.shiftKey))) {
    evenement.preventDefault();
    revenirA(retablir(historique));
    return;
  }

  const surLaCarte =
    document.activeElement === document.body || svg.contains(document.activeElement);
  if (!surLaCarte) return;

  // Pendant qu'on relie : Entrée choisit l'idée qui a le clavier, Échap abandonne.
  if (enReliant) {
    if (evenement.key === "Escape") {
      evenement.preventDefault();
      arreterRelier();
    } else if (evenement.key === "Enter") {
      evenement.preventDefault();
      const groupe = document.activeElement.closest?.(".idee");
      if (groupe) relierVers(groupe.dataset.id);
    }
    return;
  }

  // Une relation sélectionnée : Suppr l'efface, Entrée ou F2 ouvre son libellé,
  // Échap revient à l'idée sélectionnée.
  if (idRelationSelectionnee) {
    if (evenement.key === "Delete" || evenement.key === "Backspace") {
      evenement.preventDefault();
      supprimerSelection();
    } else if (evenement.key === "Enter" || evenement.key === "F2") {
      evenement.preventDefault();
      document.querySelector("#champ-libelle").focus();
    } else if (evenement.key === "Escape") {
      evenement.preventDefault();
      surClicIdee(idSelectionnee);
      svg.querySelector(`[data-id="${idSelectionnee}"]`)?.focus({ preventScroll: true });
    }
    return;
  }

  if (evenement.key.toLowerCase() === "r" && !ctrl && !evenement.altKey) {
    evenement.preventDefault();
    commencerRelier();
  } else if (evenement.key.toLowerCase() === "h" && !ctrl && !evenement.altKey) {
    evenement.preventDefault();
    harmoniserSelection();
  } else if (evenement.key.toLowerCase() === "p" && !ctrl && !evenement.altKey) {
    evenement.preventDefault();
    basculerPliage(idSelectionnee);
  } else if (evenement.altKey && (evenement.key === "ArrowUp" || evenement.key === "ArrowDown")) {
    evenement.preventDefault();
    deplacerSelection(evenement.key === "ArrowUp" ? -1 : 1);
  } else if (evenement.key === "Tab" && !evenement.shiftKey) {
    evenement.preventDefault();
    ajouterEnfantEtEcrire();
  } else if (evenement.key === "Enter") {
    evenement.preventDefault();
    ajouterVoisineEtEcrire();
  } else if (evenement.key === "Delete" || evenement.key === "Backspace") {
    evenement.preventDefault();
    supprimerSelection();
  } else if (evenement.key === "F2") {
    evenement.preventDefault();
    commencerEcriture(idSelectionnee);
  }
});

// --- Bouger dans la carte : glisser, zoomer, recentrer ------------------------

// Position d'un événement souris, en pixels depuis le coin de la zone de carte.
function pointEcran(evenement) {
  const r = svg.getBoundingClientRect();
  return { x: evenement.clientX - r.left, y: evenement.clientY - r.top };
}

// Ce qu'on est en train de faire avec la souris (ou null) :
// déplacer une idée, ou faire glisser le fond.
let geste = null;
const SEUIL_DEPLACEMENT = 4; // en pixels : en dessous, c'est un simple clic
let dernierClic = { id: null, temps: 0 };
// Un clic ailleurs (bouton, panneau…) entre deux clics n'en fait pas un double-clic.
document.addEventListener("pointerdown", (evenement) => {
  if (!svg.contains(evenement.target)) dernierClic = { id: null, temps: 0 };
});

svg.addEventListener("pointerdown", (evenement) => {
  if (evenement.button !== 0) return;
  const groupe = evenement.target.closest(".idee");
  const depart = pointEcran(evenement);
  // Pendant qu'on relie : un clic sur une idée crée la flèche, ailleurs il abandonne.
  if (enReliant) {
    evenement.preventDefault();
    if (groupe) relierVers(groupe.dataset.id);
    else arreterRelier();
    return;
  }
  const pastille = evenement.target.closest("[data-plier]"); // la pastille « +3 » d'une idée pliée
  if (pastille) {
    evenement.preventDefault();
    idSelectionnee = pastille.dataset.plier;
    idRelationSelectionnee = null;
    basculerPliage(pastille.dataset.plier);
    svg.querySelector(`[data-id="${idSelectionnee}"]`)?.focus({ preventScroll: true });
    return;
  }
  const groupeRelation = evenement.target.closest("[data-relation]"); // la flèche ou son libellé
  if (groupeRelation) {
    evenement.preventDefault();
    const id = groupeRelation.dataset.relation;
    // Double-clic sur une flèche : on écrit son libellé.
    const doubleClic = dernierClic.id === id && evenement.timeStamp - dernierClic.temps < 400;
    dernierClic = { id, temps: evenement.timeStamp };
    surClicRelation(id);
    if (doubleClic) document.querySelector("#champ-libelle").focus();
    else svg.querySelector(`[data-relation="${id}"]`)?.focus({ preventScroll: true });
    return;
  }
  if (groupe) {
    const idee = trouverIdee(carte, groupe.dataset.id);
    // Deux clics rapprochés sur la même idée = double-clic : on écrit dedans.
    const doubleClic = dernierClic.id === idee.id && evenement.timeStamp - dernierClic.temps < 400;
    dernierClic = { id: idee.id, temps: evenement.timeStamp };
    if (doubleClic) {
      evenement.preventDefault(); // garde le clavier dans le champ qui va s'ouvrir
      surClicIdee(idee.id, { ecrire: true });
      return;
    }
    surClicIdee(idee.id);
    // L'idée vient d'être redessinée : on lui donne le clavier, pour que
    // le prochain raccourci (Suppr, Tab, Ctrl+Z…) ne soit pas perdu.
    evenement.preventDefault();
    svg.querySelector(`[data-id="${idee.id}"]`)?.focus({ preventScroll: true });
    geste = { type: "idee", id: idee.id, depart, positionDepart: idee.position, aBouge: false };
  } else {
    dernierClic = { id: null, temps: 0 };
    if (idEnEcriture) terminerEcriture();
    if (idRelationSelectionnee) {
      idRelationSelectionnee = null; // un clic sur le fond désélectionne la flèche
      afficher();
    }
    geste = { type: "fond", dernier: depart, aBouge: false };
  }
  svg.setPointerCapture(evenement.pointerId); // on suit la souris même si elle sort de la carte
});

svg.addEventListener("pointermove", (evenement) => {
  if (!geste) return;
  const point = pointEcran(evenement);
  if (geste.type === "idee") {
    const dx = point.x - geste.depart.x;
    const dy = point.y - geste.depart.y;
    if (!geste.aBouge && Math.hypot(dx, dy) < SEUIL_DEPLACEMENT) return;
    geste.aBouge = true;
    // Pendant le geste, on déplace l'idée sans enregistrer à chaque mouvement.
    carte = deplacerIdee(carte, geste.id, {
      x: geste.positionDepart.x + dx / vue.echelle,
      y: geste.positionDepart.y + dy / vue.echelle,
    });
  } else {
    vue = glisser(vue, point.x - geste.dernier.x, point.y - geste.dernier.y);
    geste.dernier = point;
    geste.aBouge = true;
    svg.classList.add("en-glissement");
  }
  afficher();
});

function finirGeste() {
  if (geste?.type === "idee" && geste.aBouge) {
    // On enregistre une seule fois, à la fin : un seul « Annuler » défait tout le déplacement.
    historique = ajouterEtat(historique, carte);
    enregistrerCarte(localStorage, carte);
    afficher();
  }
  geste = null;
  svg.classList.remove("en-glissement");
}
svg.addEventListener("pointerup", finirGeste);
svg.addEventListener("pointercancel", finirGeste);

// La molette (ou deux doigts sur le pavé tactile) zoome autour de la souris.
svg.addEventListener(
  "wheel",
  (evenement) => {
    evenement.preventDefault();
    vue = zoomer(vue, Math.exp(-evenement.deltaY * 0.0015), pointEcran(evenement));
    afficher();
  },
  { passive: false },
);

function zoomerAuCentre(facteur) {
  vue = zoomer(vue, facteur, { x: svg.clientWidth / 2, y: svg.clientHeight / 2 });
  afficher();
}

// Recentre sur toute la carte, dans la partie de l'écran que le panneau ne cache pas.
function recentrer() {
  const zone = zoneLibre();
  vue = vueCentree(carte, zone.droite, svg.clientHeight);
  afficher();
}

document.querySelector("#zoom-plus").addEventListener("click", () => zoomerAuCentre(1.25));
document.querySelector("#zoom-moins").addEventListener("click", () => zoomerAuCentre(0.8));
document.querySelector("#recentrer").addEventListener("click", recentrer);

window.addEventListener("resize", () => {
  if (!ecranEditeur.hidden) afficher();
});

// --- Le panneau de l'idée sélectionnée --------------------------------------------

// Réharmonise les branches qui partent de l'idée sélectionnée, puis montre le résultat.
function harmoniserSelection() {
  if (idEnEcriture) terminerEcriture();
  changer(harmoniserSansChevauchement(carte, idSelectionnee));
  afficher();
}

preparerPanneau({
  surDisposition: (disposition) => {
    if (idEnEcriture) terminerEcriture();
    changer(harmoniserSansChevauchement(modifierDisposition(carte, idSelectionnee, disposition), idSelectionnee));
    afficher();
  },
  surHarmoniser: harmoniserSelection,
  surMonter: () => deplacerSelection(-1),
  surDescendre: () => deplacerSelection(1),
  surPlier: () => basculerPliage(idSelectionnee),
  surSuitBranche: (suit) => {
    changer(modifierSuitBranche(carte, idSelectionnee, suit));
    afficher();
  },
  surReglage: (nom, valeur) => {
    if (nom === "espacement") changer(modifierEspacement(carte, valeur));
    else changer(ranger(modifierReglage(carte, nom, valeur)));
    afficher();
  },
  surCouleur: (cle) => {
    changer(modifierCouleur(carte, idSelectionnee, cle));
    afficher();
  },
  surIcone: (icone) => {
    changer(ranger(modifierIcone(carte, idSelectionnee, icone)));
    afficher();
  },
  surNote: (note) => {
    changer(modifierNote(carte, idSelectionnee, note));
    afficher();
  },
  surLien: (lien) => {
    try {
      changer(modifierLien(carte, idSelectionnee, lien));
      afficher();
      return null;
    } catch {
      return "Ce n'est pas une adresse de page web. Exemple : fr.wikipedia.org";
    }
  },
});

// --- Exporter et importer un fichier .mapam ---------------------------------------

// Exporter : le navigateur télécharge la carte dans un fichier « Nom de la carte.mapam »
// (en général, il arrive dans le dossier Téléchargements).
document.querySelector("#exporter").addEventListener("click", () => {
  if (idEnEcriture) terminerEcriture();
  const fichier = new Blob([versFichier(carte)], { type: "application/json" });
  const adresse = URL.createObjectURL(fichier);
  const lien = document.createElement("a");
  lien.href = adresse;
  lien.download = nomDeFichier(carte);
  lien.click();
  setTimeout(() => URL.revokeObjectURL(adresse), 1000);
});

// Importer : le bouton ouvre la fenêtre de choix de fichier de l'ordinateur.
const champFichier = document.querySelector("#fichier-import");
const erreurImport = document.querySelector("#erreur-import");
document.querySelector("#importer").addEventListener("click", () => champFichier.click());

champFichier.addEventListener("change", async () => {
  const fichier = champFichier.files[0];
  champFichier.value = ""; // pour pouvoir choisir encore le même fichier ensuite
  if (!fichier) return;
  erreurImport.hidden = true;
  try {
    const lue = depuisFichier(await fichier.text());
    const carteImportee = carteAImporter(lue, (id) => lireCarte(localStorage, id) !== null);
    enregistrerCarte(localStorage, carteImportee);
    location.hash = `carte=${encodeURIComponent(carteImportee.id)}`; // on l'ouvre tout de suite
  } catch (erreur) {
    erreurImport.textContent = `« ${fichier.name} » n'a pas pu être importé. ${erreur.message}`;
    erreurImport.hidden = false;
  }
});

// --- Les deux écrans : bibliothèque et éditeur ---------------------------------

function ouvrirCarte(carteOuverte) {
  carte = carteOuverte;
  historique = creerHistorique(carte); // l'historique repart de zéro pour chaque carte
  idSelectionnee = ideeCentrale(carte).id;
  idRelationSelectionnee = null;
  enReliant = false;
  idEnEcriture = null;
  erreurImport.hidden = true;
  champ.hidden = true;
  ecranBibliotheque.hidden = true;
  ecranEditeur.hidden = false;
  document.title = `${nomDeCarte(carte)} · Mapam`;
  recentrer();
}

function montrerBibliotheque() {
  if (idEnEcriture) terminerEcriture();
  ecranEditeur.hidden = true;
  ecranBibliotheque.hidden = false;
  document.title = "Mapam";
  dessinerBibliotheque(
    document.querySelector("#liste-cartes"),
    document.querySelector("#bibliotheque-vide"),
    listerCartes(localStorage),
    (resume) => {
      if (confirm(`Supprimer la carte « ${resume.nom} » ? Cette action est définitive.`)) {
        supprimerCarte(localStorage, resume.id);
        montrerBibliotheque();
      }
    },
  );
}

// Lit l'adresse de la page et montre le bon écran.
function suivreAdresse() {
  const correspondance = location.hash.match(/^#carte=(.+)$/);
  const carteDemandee = correspondance && lireCarte(localStorage, decodeURIComponent(correspondance[1]));
  if (carteDemandee) {
    ouvrirCarte(carteDemandee);
  } else {
    if (location.hash) history.replaceState(null, "", location.pathname); // carte introuvable
    montrerBibliotheque();
  }
}

document.querySelector("#nouvelle-carte").addEventListener("click", () => {
  const nouvelle = creerCarte("Ma carte");
  enregistrerCarte(localStorage, nouvelle);
  location.hash = `carte=${encodeURIComponent(nouvelle.id)}`;
});

window.addEventListener("hashchange", suivreAdresse);
suivreAdresse();
