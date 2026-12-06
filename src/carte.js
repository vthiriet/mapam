// Le cœur de la carte : la description d'une carte et les actions possibles dessus.
// Ce fichier ne sait rien de l'écran ni de l'enregistrement : on peut le tester tout seul.

// Numéro de version du format d'une carte (utile pour les fichiers .mapam et Supabase plus tard).
export const VERSION_FORMAT = 1;

// Crée un identifiant unique, par exemple pour une carte ou une idée.
function nouvelIdentifiant() {
  return crypto.randomUUID();
}

// Crée une nouvelle carte : une seule idée, l'idée centrale, et aucune relation.
export function creerCarte(texte = "Nouvelle carte") {
  const ideeCentrale = {
    id: nouvelIdentifiant(),
    texte,
    parente: null, // l'idée centrale n'a pas d'idée parente
    position: { x: 0, y: 0 },
  };
  return {
    id: nouvelIdentifiant(),
    versionFormat: VERSION_FORMAT,
    modifieeLe: new Date().toISOString(),
    idees: [ideeCentrale],
    relations: [],
  };
}

// Renvoie l'idée centrale d'une carte (la seule sans idée parente).
export function ideeCentrale(carte) {
  return carte.idees.find((idee) => idee.parente === null);
}

// Le nom d'une carte est toujours le texte de son idée centrale.
export function nomDeCarte(carte) {
  return ideeCentrale(carte).texte;
}
