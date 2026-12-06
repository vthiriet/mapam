// Le panneau « Idée sélectionnée », à droite de la carte :
// choisir la couleur, l'icône, la note et le lien web de l'idée sélectionnée.

import { COULEURS, reglagesDe, couleurAffichee, suitSaBranche, nombreCachees, trouverIdee } from "./carte.js";
import { dispositionDe } from "./disposition.js";

const SUGGESTIONS_ICONES = ["💡", "⭐", "✅", "❓", "❗", "📌", "❤️", "🎯"];

// Prépare le panneau une fois pour toutes. Les fonctions « surCouleur » et
// « surIcone » sont appelées quand Valentin choisit une couleur ou une icône.
export function preparerPanneau({
  surCouleur,
  surIcone,
  surNote,
  surLien,
  surDisposition,
  surHarmoniser,
  surReglage,
  surMonter,
  surDescendre,
  surPlier,
  surSuitBranche,
}) {
  document.querySelector("#monter").addEventListener("click", surMonter);
  document.querySelector("#descendre").addEventListener("click", surDescendre);
  document.querySelector("#plier").addEventListener("click", surPlier);
  const caseBranche = document.querySelector("#case-suit-branche");
  caseBranche.addEventListener("change", () => surSuitBranche(caseBranche.checked));
  // Les réglages de la carte. L'espacement est appliqué quand on lâche le curseur.
  const curseur = document.querySelector("#curseur-espacement");
  curseur.addEventListener("change", () => surReglage("espacement", Number(curseur.value)));
  for (const [id, nom] of [["#case-rangement-auto", "rangementAuto"], ["#case-branches-affinees", "branchesAffinees"]]) {
    const caseACocher = document.querySelector(id);
    caseACocher.addEventListener("change", () => surReglage(nom, caseACocher.checked));
  }
  for (const bouton of document.querySelectorAll(".choix-disposition [data-disposition]")) {
    bouton.addEventListener("click", () => surDisposition(bouton.dataset.disposition));
  }
  document.querySelector("#reharmoniser").addEventListener("click", surHarmoniser);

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
// « aDesEnfants » dit si l'idée a des idées enfants à réharmoniser.
export function mettreAJourPanneau(idee, aDesEnfants = false) {
  const disposition = dispositionDe(idee);
  for (const bouton of document.querySelectorAll(".choix-disposition [data-disposition]")) {
    bouton.setAttribute("aria-pressed", String(bouton.dataset.disposition === disposition));
  }
  const estCentrale = idee.parente === null;
  document.querySelector("#aide-disposition").textContent =
    disposition === "autour"
      ? estCentrale
        ? "Les idées enfants se répartissent sur les quatre côtés : en haut, à droite, en bas et à gauche."
        : "Les idées enfants se répartissent au-dessus, à côté et en dessous."
      : estCentrale
        ? "Les idées enfants partent toutes à droite, en colonne."
        : "Les idées enfants partent en colonne, vers l'extérieur de la carte.";
  document.querySelector("#reharmoniser").disabled = !aDesEnfants;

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

// --- Quand une relation est sélectionnée -------------------------------------

// Prépare la partie « Relation sélectionnée » du panneau.
export function preparerPanneauRelation({ surLibelle, surInverser, surSupprimer }) {
  const champLibelle = document.querySelector("#champ-libelle");
  champLibelle.addEventListener("change", () => surLibelle(champLibelle.value));
  // Entrée ou Échap valident le libellé et rendent le clavier à la carte.
  champLibelle.addEventListener("keydown", (evenement) => {
    if (evenement.key === "Enter" || evenement.key === "Escape") {
      evenement.preventDefault();
      evenement.stopPropagation(); // sinon la carte recevrait aussi la touche
      surLibelle(champLibelle.value);
      document.querySelector("[data-relation].relation-selectionnee")?.focus({ preventScroll: true });
    }
  });
  document.querySelector("#inverser-relation").addEventListener("click", surInverser);
  document.querySelector("#supprimer-relation").addEventListener("click", surSupprimer);
}

// Montre dans le panneau soit l'idée sélectionnée, soit la relation sélectionnée.
// « relation » vaut null quand c'est une idée qui est sélectionnée.
export function montrerPanneau(idee, relation, carte) {
  document.querySelector("#panneau-idee").hidden = Boolean(relation);
  document.querySelector("#panneau-relation").hidden = !relation;
  document.querySelector("#titre-panneau").textContent = relation ? "Relation sélectionnée" : "Idée sélectionnée";
  if (!relation) {
    mettreAJourPanneau(idee, carte.idees.some((i) => i.parente === idee.id));
    montrerReglages(idee.parente === null, reglagesDe(carte));
    montrerBrancheEtPliage(idee, carte);
    return;
  }
  const texteDe = (id) => carte.idees.find((i) => i.id === id)?.texte ?? "";
  document.querySelector("#de-vers").textContent =
    `De « ${texteDe(relation.origine)} » vers « ${texteDe(relation.destination)} »`;
  const champLibelle = document.querySelector("#champ-libelle");
  if (document.activeElement !== champLibelle) champLibelle.value = relation.libelle;
}

// Les réglages de la carte ne se montrent que quand l'idée centrale est sélectionnée.
function montrerReglages(visibles, reglages) {
  document.querySelector("#reglages-carte").hidden = !visibles;
  const curseur = document.querySelector("#curseur-espacement");
  if (document.activeElement !== curseur) curseur.value = String(reglages.espacement);
  curseur.setAttribute("aria-valuetext", reglages.espacement < 0.9 ? "Compact" : reglages.espacement > 1.1 ? "Aéré" : "Normal");
  document.querySelector("#case-rangement-auto").checked = reglages.rangementAuto;
  document.querySelector("#case-branches-affinees").checked = reglages.branchesAffinees;
}

// Couleur par branche, place parmi les voisines et pliage de l'idée sélectionnée.
function montrerBrancheEtPliage(idee, carte) {
  const estCentrale = idee.parente === null;
  document.querySelector("#section-voisines").hidden = estCentrale;
  document.querySelector("#ligne-suit-branche").hidden = estCentrale;
  document.querySelector("#case-suit-branche").checked = suitSaBranche(idee);
  // Si l'idée affiche une couleur héritée, on dit de quelle idée elle vient.
  const aide = document.querySelector("#aide-couleur");
  const affichee = couleurAffichee(carte, idee);
  if (!idee.couleur && affichee !== "defaut") {
    let source = trouverIdee(carte, idee.parente);
    while (!source.couleur) source = trouverIdee(carte, source.parente);
    aide.textContent = `Elle a pris la couleur de « ${source.texte} ».`;
  } else {
    aide.textContent = "Sans couleur à elle, l'idée prend celle de son idée parente.";
  }
  const bouton = document.querySelector("#plier");
  const nombre = nombreCachees(carte, idee.id);
  const pluriel = nombre > 1 ? "s" : "";
  bouton.disabled = nombre === 0;
  bouton.textContent = idee.pliee
    ? `Déplier (${nombre} idée${pluriel} cachée${pluriel})`
    : nombre === 0
      ? "Plier (aucune idée enfant)"
      : `Plier la descendance (${nombre} idée${pluriel})`;
  bouton.setAttribute("aria-pressed", String(Boolean(idee.pliee)));
}
