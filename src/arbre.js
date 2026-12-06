// Petites fonctions pour parcourir l'arbre des idées.
// (Elles sont à part pour que carte.js et disposition.js puissent toutes deux s'en servir.)

// Renvoie les identifiants d'une idée et de toute sa descendance
// (ses idées enfants, leurs enfants, et ainsi de suite).
export function idsDescendance(carte, id) {
  const ids = new Set([id]);
  let ajoute = true;
  while (ajoute) {
    ajoute = false;
    for (const idee of carte.idees) {
      if (idee.parente !== null && ids.has(idee.parente) && !ids.has(idee.id)) {
        ids.add(idee.id);
        ajoute = true;
      }
    }
  }
  return ids;
}

// Renvoie les identifiants des idées cachées : celles qui sont sous une idée pliée.
// (L'idée pliée elle-même reste visible.)
export function idsCachees(carte) {
  const cachees = new Set();
  for (const idee of carte.idees) {
    if (!idee.pliee) continue;
    for (const id of idsDescendance(carte, idee.id)) if (id !== idee.id) cachees.add(id);
  }
  return cachees;
}
