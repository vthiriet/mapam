// L'écran « Bibliothèque » : la liste de toutes les cartes enregistrées.

const FORMAT_DATE = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

// Dessine la liste des cartes dans l'élément <ul> donné.
// « surSupprimer » est appelée avec l'identifiant de la carte à supprimer.
export function dessinerBibliotheque(liste, vide, resumes, surSupprimer) {
  liste.replaceChildren();
  vide.hidden = resumes.length > 0;

  for (const resume of resumes) {
    const ligne = document.createElement("li");
    ligne.className = "ligne-carte";

    const lien = document.createElement("a");
    lien.className = "lien-carte";
    lien.href = `#carte=${encodeURIComponent(resume.id)}`;
    lien.textContent = resume.nom;

    const date = document.createElement("span");
    date.className = "date-carte";
    date.textContent = `Modifiée le ${FORMAT_DATE.format(new Date(resume.modifieeLe))}`;

    const supprimer = document.createElement("button");
    supprimer.type = "button";
    supprimer.className = "bouton-secondaire";
    supprimer.textContent = "Supprimer";
    supprimer.setAttribute("aria-label", `Supprimer la carte « ${resume.nom} »`);
    supprimer.addEventListener("click", () => surSupprimer(resume));

    const texte = document.createElement("div");
    texte.className = "texte-carte";
    texte.append(lien, date);
    ligne.append(texte, supprimer);
    liste.append(ligne);
  }
}
