// Le chef d'orchestre : garde la carte en cours, réagit aux clics et au clavier,
// et demande à l'affichage de redessiner après chaque changement.
// Après chaque changement, la carte est enregistrée dans le navigateur.

import {
  creerCarte,
  ideeCentrale,
  nomDeCarte,
  trouverIdee,
  ajouterIdeeEnfant,
  ajouterIdeeVoisine,
  modifierTexte,
} from "./carte.js";
import { dessinerCarte, rectangleAEcran } from "./affichage.js";
import { enregistrerCarte, lireDerniereCarte } from "./enregistrement.js";

const svg = document.querySelector("#carte");
const zone = document.querySelector(".zone-carte");
const titre = document.querySelector("#nom-carte");
const boutonAjouter = document.querySelector("#ajouter-idee");
const champ = document.querySelector("#champ-texte");

// L'état de l'écran : la carte affichée, l'idée sélectionnée,
// et l'idée dont on est en train d'écrire le texte (ou null).
// À l'ouverture, on reprend la dernière carte enregistrée, ou on en crée une.
let carte = lireDerniereCarte(localStorage) ?? creerCarte("Ma carte");
let idSelectionnee = ideeCentrale(carte).id;
let idEnEcriture = null;

// Enregistre la carte, puis la redessine. À appeler après chaque changement.
function changer(nouvelleCarte) {
  if (nouvelleCarte !== carte) {
    carte = nouvelleCarte;
    enregistrerCarte(localStorage, carte);
  }
}

function afficher() {
  titre.textContent = nomDeCarte(carte);
  dessinerCarte(svg, carte, idSelectionnee, surClicIdee);
  if (idEnEcriture) placerChamp();
}

function surClicIdee(id, options = {}) {
  if (idEnEcriture && id !== idEnEcriture) terminerEcriture();
  if (id !== idSelectionnee) {
    idSelectionnee = id;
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
  changer(modifierTexte(carte, idEnEcriture, champ.value));
  idEnEcriture = null;
  champ.hidden = true;
  afficher();
  svg.querySelector(`[data-id="${idSelectionnee}"]`)?.focus({ preventScroll: true });
}

// --- Ajouter des idées ---------------------------------------------------------

function ajouterEnfantEtEcrire() {
  const resultat = ajouterIdeeEnfant(carte, idSelectionnee);
  changer(resultat.carte);
  idSelectionnee = resultat.idee.id;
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
  changer(resultat.carte);
  idSelectionnee = resultat.idee.id;
  afficher();
  commencerEcriture(resultat.idee.id);
}

boutonAjouter.addEventListener("click", ajouterEnfantEtEcrire);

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
  if (idEnEcriture) return;
  const surLaCarte =
    document.activeElement === document.body || svg.contains(document.activeElement);
  if (!surLaCarte) return;

  if (evenement.key === "Tab" && !evenement.shiftKey) {
    evenement.preventDefault();
    ajouterEnfantEtEcrire();
  } else if (evenement.key === "Enter") {
    evenement.preventDefault();
    ajouterVoisineEtEcrire();
  } else if (evenement.key === "F2") {
    evenement.preventDefault();
    commencerEcriture(idSelectionnee);
  }
});

window.addEventListener("resize", afficher);

enregistrerCarte(localStorage, carte); // une carte toute neuve est enregistrée tout de suite
afficher();
