// L'historique : la liste des états successifs de la carte ouverte,
// pour annuler et rétablir. Il n'est pas enregistré : il vaut pour la séance en cours.
//
// Un historique, c'est { passe, present, futur } :
//   - present : la carte telle qu'elle est maintenant ;
//   - passe : les états précédents, du plus ancien au plus récent ;
//   - futur : les états annulés, que l'on peut rétablir.

const TAILLE_MAX = 100; // au-delà, on oublie les états les plus anciens

export function creerHistorique(carte) {
  return { passe: [], present: carte, futur: [] };
}

// Ajoute un nouvel état. Après une nouvelle action, on ne peut plus rétablir
// ce qui avait été annulé.
export function ajouterEtat(historique, carte) {
  if (carte === historique.present) return historique;
  return {
    passe: [...historique.passe, historique.present].slice(-TAILLE_MAX),
    present: carte,
    futur: [],
  };
}

export function peutAnnuler(historique) {
  return historique.passe.length > 0;
}

export function peutRetablir(historique) {
  return historique.futur.length > 0;
}

// Revient à l'état précédent.
export function annuler(historique) {
  if (!peutAnnuler(historique)) return historique;
  return {
    passe: historique.passe.slice(0, -1),
    present: historique.passe.at(-1),
    futur: [historique.present, ...historique.futur],
  };
}

// Refait l'action qui vient d'être annulée.
export function retablir(historique) {
  if (!peutRetablir(historique)) return historique;
  return {
    passe: [...historique.passe, historique.present],
    present: historique.futur[0],
    futur: historique.futur.slice(1),
  };
}
