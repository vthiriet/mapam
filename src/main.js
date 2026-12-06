// Le chef d'orchestre : garde la carte en cours, réagit aux clics,
// et demande à l'affichage de redessiner après chaque changement.
// (Pour l'instant la carte n'est pas enregistrée : ce sera la tâche 4.)

import { creerCarte, ideeCentrale, nomDeCarte, ajouterIdeeEnfant } from "./carte.js";
import { dessinerCarte } from "./affichage.js";

const svg = document.querySelector("#carte");
const titre = document.querySelector("#nom-carte");
const boutonAjouter = document.querySelector("#ajouter-idee");

// L'état de l'écran : la carte affichée et l'idée sélectionnée.
let carte = creerCarte("Ma carte");
let idSelectionnee = ideeCentrale(carte).id;

function selectionner(id) {
  if (id === idSelectionnee) return;
  idSelectionnee = id;
  afficher();
}

function afficher() {
  titre.textContent = nomDeCarte(carte);
  dessinerCarte(svg, carte, idSelectionnee, selectionner);
}

boutonAjouter.addEventListener("click", () => {
  const resultat = ajouterIdeeEnfant(carte, idSelectionnee);
  carte = resultat.carte;
  idSelectionnee = resultat.idee.id; // la nouvelle idée devient l'idée sélectionnée
  afficher();
});

// Quand la fenêtre change de taille, on recadre la carte.
window.addEventListener("resize", afficher);

afficher();
