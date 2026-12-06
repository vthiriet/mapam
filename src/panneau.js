// Le panneau « Idée sélectionnée », à droite de la carte :
// choisir la couleur, l'icône, la note et le lien web de l'idée sélectionnée.

import { COULEURS } from "./carte.js";

const SUGGESTIONS_ICONES = ["💡", "⭐", "✅", "❓", "❗", "📌", "❤️", "🎯"];

// Prépare le panneau une fois pour toutes. Les fonctions « surCouleur » et
// « surIcone » sont appelées quand Valentin choisit une couleur ou une icône.
export function preparerPanneau({ surCouleur, surIcone, surNote, surLien }) {
  const nuancier = document.querySelector("#nuancier");
  for (const couleur of COULEURS) {
    const bouton = document.createElement("button");
    bouton.type = "button";
    bouton.className = `pastille idee-couleur-${couleur.cle}`;
    bouton.dataset.couleur = couleur.cle;
    bouton.title = couleur.nom;
    bouton.setAttribute("aria-label", couleur.nom);
    bouton.addEventListener("click", () => surCouleur(couleur.cle));
    nuancier.append(bouton);
  }

  const champIcone = document.querySelector("#champ-icone");
  champIcone.addEventListener("change", () => surIcone(champIcone.value));

  const suggestions = document.querySelector("#suggestions-icones");
  for (const emoji of SUGGESTIONS_ICONES) {
    const bouton = document.createElement("button");
    bouton.type = "button";
    bouton.className = "suggestion-icone";
    bouton.textContent = emoji;
    bouton.setAttribute("aria-label", `Icône ${emoji}`);
    bouton.addEventListener("click", () => surIcone(emoji));
    suggestions.append(bouton);
  }

  document.querySelector("#retirer-icone").addEventListener("click", () => surIcone(""));

  const champNote = document.querySelector("#champ-note");
  champNote.addEventListener("change", () => surNote(champNote.value));

  // Le lien est vérifié quand on quitte le champ ou qu'on appuie sur Entrée.
  // « surLien » renvoie un message d'erreur, ou rien si tout va bien.
  const champLien = document.querySelector("#champ-lien");
  const erreur = document.querySelector("#erreur-lien");
  champLien.addEventListener("change", () => {
    const message = surLien(champLien.value);
    erreur.textContent = message ?? "";
    erreur.hidden = !message;
    champLien.setAttribute("aria-invalid", String(Boolean(message)));
  });
}

// Montre dans le panneau l'état de l'idée sélectionnée.
export function mettreAJourPanneau(idee) {
  const actuelle = idee.couleur ?? "defaut";
  for (const bouton of document.querySelectorAll("#nuancier .pastille")) {
    bouton.setAttribute("aria-pressed", String(bouton.dataset.couleur === actuelle));
  }
  const champIcone = document.querySelector("#champ-icone");
  if (document.activeElement !== champIcone) champIcone.value = idee.icone ?? "";
  document.querySelector("#retirer-icone").disabled = !idee.icone;

  const champNote = document.querySelector("#champ-note");
  if (document.activeElement !== champNote) champNote.value = idee.note ?? "";

  const champLien = document.querySelector("#champ-lien");
  const ouvrir = document.querySelector("#ouvrir-lien");
  if (document.activeElement !== champLien && champLien.getAttribute("aria-invalid") !== "true") {
    champLien.value = idee.lien ?? "";
  }
  ouvrir.hidden = !idee.lien;
  if (idee.lien) ouvrir.href = idee.lien;
}

// Efface un éventuel message d'erreur du lien (quand on change d'idée).
export function effacerErreurLien() {
  document.querySelector("#erreur-lien").hidden = true;
  document.querySelector("#champ-lien").setAttribute("aria-invalid", "false");
}
