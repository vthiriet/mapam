// L'enregistrement local : range les cartes dans la mémoire du navigateur
// (le « localStorage ») et les relit à l'ouverture.
//
// Chaque fonction reçoit le « stockage » en paramètre plutôt que d'utiliser
// directement localStorage : dans les tests, on lui passe une fausse mémoire.

const PREFIXE_CARTE = "mapam:carte:";
const CLE_DERNIERE_CARTE = "mapam:derniere-carte";

// Enregistre une carte (en la transformant en texte JSON) et la retient
// comme la dernière carte ouverte.
export function enregistrerCarte(stockage, carte) {
  stockage.setItem(PREFIXE_CARTE + carte.id, JSON.stringify(carte));
  stockage.setItem(CLE_DERNIERE_CARTE, carte.id);
}

// Relit une carte enregistrée. Renvoie null si elle n'existe pas
// ou si ce qui est enregistré est abîmé.
export function lireCarte(stockage, id) {
  const texte = stockage.getItem(PREFIXE_CARTE + id);
  if (texte === null) return null;
  try {
    const carte = JSON.parse(texte);
    return Array.isArray(carte?.idees) && Array.isArray(carte?.relations) ? carte : null;
  } catch {
    return null;
  }
}

// Relit la dernière carte ouverte, ou null s'il n'y en a pas encore.
export function lireDerniereCarte(stockage) {
  const id = stockage.getItem(CLE_DERNIERE_CARTE);
  return id === null ? null : lireCarte(stockage, id);
}

// Renvoie un résumé de toutes les cartes enregistrées : { id, nom, modifieeLe },
// de la plus récemment modifiée à la plus ancienne. Les cartes abîmées sont ignorées.
export function listerCartes(stockage) {
  const resumes = [];
  for (let i = 0; i < stockage.length; i++) {
    const cle = stockage.key(i);
    if (!cle?.startsWith(PREFIXE_CARTE)) continue;
    const carte = lireCarte(stockage, cle.slice(PREFIXE_CARTE.length));
    if (!carte) continue;
    const centrale = carte.idees.find((idee) => idee.parente === null);
    resumes.push({ id: carte.id, nom: centrale?.texte ?? "Sans nom", modifieeLe: carte.modifieeLe });
  }
  return resumes.sort((a, b) => (a.modifieeLe < b.modifieeLe ? 1 : -1));
}

// Supprime une carte enregistrée.
export function supprimerCarte(stockage, id) {
  stockage.removeItem(PREFIXE_CARTE + id);
  if (stockage.getItem(CLE_DERNIERE_CARTE) === id) stockage.removeItem(CLE_DERNIERE_CARTE);
}
