// Le panneau « Idée sélectionnée », à droite de la carte :
// choisir la couleur et l'icône de l'idée sélectionnée.

import { COULEURS } from "./carte.js";

const SUGGESTIONS_ICONES = ["💡", "⭐", "✅", "❓", "❗", "📌", "❤️", "🎯"];

// Prépare le panneau une fois pour toutes. Les fonctions « surCouleur » et
// « surIcone » sont appelées quand Valentin choisit une couleur ou une icône.
export function preparerPanneau({ surCouleur, surIcone }) {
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
}
