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

// ---------------------------------------------------------------------------
// Les idées enfants
// ---------------------------------------------------------------------------

// Taille d'une idée à l'écran : voir geometrie.js ; placement des idées : voir disposition.js.
import { placeLibre } from "./disposition.js";
import { idsDescendance } from "./arbre.js";
export { idsDescendance, idsCachees } from "./arbre.js";
import { largeurDe, positionApresChangement } from "./geometrie.js";
export { HAUTEUR_IDEE, largeurDe, rectangleDe, centreDe } from "./geometrie.js";

// Renvoie l'idée qui porte cet identifiant, ou undefined si elle n'existe pas.
export function trouverIdee(carte, id) {
  return carte.idees.find((idee) => idee.id === id);
}

// Renvoie les idées enfants d'une idée, dans l'ordre où elles ont été ajoutées.
export function ideesEnfants(carte, idParente) {
  return carte.idees.filter((idee) => idee.parente === idParente);
}

// Ajoute une idée enfant sous l'idée « idParente ».
// La carte d'origine n'est pas modifiée : on renvoie une nouvelle carte
// (ce sera utile pour le bouton Annuler), ainsi que la nouvelle idée.
export function ajouterIdeeEnfant(carte, idParente, texte = "Nouvelle idée") {
  const parente = trouverIdee(carte, idParente);
  if (!parente) {
    throw new Error(`Aucune idée ne porte l'identifiant « ${idParente} ».`);
  }
  const idee = {
    id: nouvelIdentifiant(),
    texte,
    parente: parente.id,
    position: placeLibre(carte, parente, largeurDe({ texte, parente: parente.id })),
  };
  const nouvelleCarte = {
    ...carte,
    modifieeLe: new Date().toISOString(),
    idees: [...carte.idees, idee],
  };
  return { carte: nouvelleCarte, idee };
}

// ---------------------------------------------------------------------------
// Modifier le texte, ajouter une idée voisine
// ---------------------------------------------------------------------------

// Change le texte d'une idée. Un texte vide (ou fait d'espaces) est ignoré :
// l'idée garde son texte précédent. Renvoie une nouvelle carte.
export function modifierTexte(carte, id, texte) {
  const idee = trouverIdee(carte, id);
  if (!idee) {
    throw new Error(`Aucune idée ne porte l'identifiant « ${id} ».`);
  }
  const propre = texte.trim();
  if (propre === "" || propre === idee.texte) return carte;
  return {
    ...carte,
    modifieeLe: new Date().toISOString(),
    idees: carte.idees.map((i) => (i.id === id ? redimensionner(carte, i, { ...i, texte: propre }) : i)),
  };
}

// Quand la largeur d'une idée change avec son contenu, on garde fixe le bord
// tourné vers son idée parente (voir geometrie.js). Renvoie l'idée « apres » corrigée.
function redimensionner(carte, avant, apres) {
  const parente = avant.parente === null ? null : trouverIdee(carte, avant.parente);
  return { ...apres, position: positionApresChangement(avant, apres, parente) };
}

// Ajoute une idée voisine : une idée qui a la même idée parente que « id ».
// L'idée centrale n'a pas de voisine possible : dans ce cas, c'est refusé.
export function ajouterIdeeVoisine(carte, id, texte = "Nouvelle idée") {
  const idee = trouverIdee(carte, id);
  if (!idee) {
    throw new Error(`Aucune idée ne porte l'identifiant « ${id} ».`);
  }
  if (idee.parente === null) {
    throw new Error("L'idée centrale ne peut pas avoir d'idée voisine.");
  }
  return ajouterIdeeEnfant(carte, idee.parente, texte);
}

// ---------------------------------------------------------------------------
// Déplacer une idée
// ---------------------------------------------------------------------------

// Place une idée à une nouvelle position (coordonnées de la carte).
// Toute sa descendance la suit, pour que la branche garde sa forme harmonieuse.
// Les branches suivent d'elles-mêmes, puisqu'elles sont dessinées à partir des
// positions des idées. Renvoie une nouvelle carte.
export function deplacerIdee(carte, id, position) {
  const idee = trouverIdee(carte, id);
  if (!idee) {
    throw new Error(`Aucune idée ne porte l'identifiant « ${id} ».`);
  }
  const x = Math.round(position.x);
  const y = Math.round(position.y);
  const suivent = idsDescendance(carte, id);
  const dx = x - idee.position.x;
  const dy = y - idee.position.y;
  return {
    ...carte,
    modifieeLe: new Date().toISOString(),
    idees: carte.idees.map((i) => {
      if (!suivent.has(i.id)) return i;
      const deplacee = { ...i, position: { x: i.position.x + dx, y: i.position.y + dy } };
      // Placée à la main, l'idée oublie l'axe noté au dernier rangement : sa branche
      // partira du bord le plus proche (voir axeDe dans geometrie.js).
      if (i.id === id) delete deplacee.axe;
      return deplacee;
    }),
  };
}

// ---------------------------------------------------------------------------
// Supprimer une idée
// ---------------------------------------------------------------------------

// Supprime une idée, toute sa descendance, et toutes les relations qui touchent
// l'une de ces idées. L'idée centrale ne peut pas être supprimée.
export function supprimerIdee(carte, id) {
  const idee = trouverIdee(carte, id);
  if (!idee) {
    throw new Error(`Aucune idée ne porte l'identifiant « ${id} ».`);
  }
  if (idee.parente === null) {
    throw new Error("L'idée centrale ne peut pas être supprimée.");
  }
  const aSupprimer = idsDescendance(carte, id);
  return {
    ...carte,
    modifieeLe: new Date().toISOString(),
    idees: carte.idees.filter((i) => !aSupprimer.has(i.id)),
    relations: carte.relations.filter(
      (r) => !aSupprimer.has(r.origine) && !aSupprimer.has(r.destination),
    ),
  };
}

// ---------------------------------------------------------------------------
// Couleur et icône d'une idée
// ---------------------------------------------------------------------------

// Les couleurs possibles pour une idée (leurs teintes sont dans styles/tokens.css).
// « defaut » est le gris d'une nouvelle idée.
export const COULEURS = [
  { cle: "defaut", nom: "Gris" },
  { cle: "rose", nom: "Rose" },
  { cle: "peche", nom: "Pêche" },
  { cle: "jaune", nom: "Jaune" },
  { cle: "vert", nom: "Vert tendre" },
  { cle: "aqua", nom: "Aqua" },
  { cle: "bleu", nom: "Bleu ciel" },
  { cle: "lavande", nom: "Lavande" },
  { cle: "mauve", nom: "Mauve" },
];

// Renvoie une nouvelle carte où l'idée « id » a reçu les changements donnés.
function changerIdee(carte, id, changements) {
  if (!trouverIdee(carte, id)) {
    throw new Error(`Aucune idée ne porte l'identifiant « ${id} ».`);
  }
  return {
    ...carte,
    modifieeLe: new Date().toISOString(),
    idees: carte.idees.map((i) => (i.id === id ? redimensionner(carte, i, { ...i, ...changements }) : i)),
  };
}

// Donne une couleur à une idée. « defaut » remet le gris de départ.
export function modifierCouleur(carte, id, cle) {
  if (!COULEURS.some((c) => c.cle === cle)) {
    throw new Error(`« ${cle} » n'est pas une couleur de Mapam.`);
  }
  const idee = trouverIdee(carte, id);
  if ((idee?.couleur ?? "defaut") === cle) return carte;
  return changerIdee(carte, id, { couleur: cle === "defaut" ? undefined : cle });
}

// Garde le premier caractère visible d'un texte (un emoji peut être fait
// de plusieurs « morceaux » invisibles : ce découpage les garde ensemble).
export function premierSymbole(texte) {
  const propre = (texte ?? "").trim();
  if (propre === "") return "";
  const [premier] = new Intl.Segmenter("fr", { granularity: "grapheme" }).segment(propre);
  return premier.segment;
}

// Donne une icône (un emoji) à une idée ; un texte vide la retire.
export function modifierIcone(carte, id, icone) {
  const symbole = premierSymbole(icone);
  const idee = trouverIdee(carte, id);
  if ((idee?.icone ?? "") === symbole) return carte;
  return changerIdee(carte, id, { icone: symbole === "" ? undefined : symbole });
}

// ---------------------------------------------------------------------------
// Note et lien web d'une idée
// ---------------------------------------------------------------------------

// Écrit la note d'une idée (un texte plus long, caché derrière elle).
// Une note vide est retirée.
export function modifierNote(carte, id, note) {
  const propre = (note ?? "").trim();
  const idee = trouverIdee(carte, id);
  if ((idee?.note ?? "") === propre) return carte;
  return changerIdee(carte, id, { note: propre === "" ? undefined : propre });
}

// Vérifie et complète l'adresse d'une page web. « exemple.fr » devient
// « https://exemple.fr ». Renvoie null si ce n'est pas une adresse web valable.
export function normaliserLien(texte) {
  const propre = (texte ?? "").trim();
  if (propre === "") return "";
  const avecProtocole = /^[a-z][a-z0-9+.-]*:/i.test(propre) ? propre : `https://${propre}`;
  try {
    const adresse = new URL(avecProtocole);
    const valable =
      (adresse.protocol === "https:" || adresse.protocol === "http:") && adresse.hostname.includes(".");
    return valable ? adresse.href : null;
  } catch {
    return null;
  }
}

// Attache un lien web à une idée ; un texte vide le retire.
// Une adresse qui n'est pas une page web (ou mal écrite) est refusée.
export function modifierLien(carte, id, texte) {
  const lien = normaliserLien(texte);
  if (lien === null) {
    throw new Error(`« ${texte} » n'est pas une adresse de page web.`);
  }
  const idee = trouverIdee(carte, id);
  if ((idee?.lien ?? "") === lien) return carte;
  return changerIdee(carte, id, { lien: lien === "" ? undefined : lien });
}

// ---------------------------------------------------------------------------
// Les relations : des flèches libres d'une idée vers une autre
// ---------------------------------------------------------------------------

// Renvoie la relation qui porte cet identifiant, ou undefined.
export function trouverRelation(carte, id) {
  return carte.relations.find((r) => r.id === id);
}

// Ajoute une relation de l'idée « origine » vers l'idée « destination ».
// Renvoie { carte, relation }. Une idée ne peut pas être reliée à elle-même,
// ni à une idée qui n'existe pas. Si la même flèche existe déjà, on la renvoie
// sans en ajouter une deuxième.
export function ajouterRelation(carte, origine, destination, libelle = "") {
  if (origine === destination) {
    throw new Error("Une idée ne peut pas être reliée à elle-même.");
  }
  for (const id of [origine, destination]) {
    if (!trouverIdee(carte, id)) {
      throw new Error(`Aucune idée ne porte l'identifiant « ${id} ».`);
    }
  }
  const existante = carte.relations.find((r) => r.origine === origine && r.destination === destination);
  if (existante) return { carte, relation: existante };
  const relation = { id: nouvelIdentifiant(), origine, destination, libelle: libelle.trim() };
  return {
    carte: { ...carte, modifieeLe: new Date().toISOString(), relations: [...carte.relations, relation] },
    relation,
  };
}

// Renvoie une nouvelle carte où la relation « id » a reçu les changements donnés.
function changerRelation(carte, id, changements) {
  if (!trouverRelation(carte, id)) {
    throw new Error(`Aucune relation ne porte l'identifiant « ${id} ».`);
  }
  return {
    ...carte,
    modifieeLe: new Date().toISOString(),
    relations: carte.relations.map((r) => (r.id === id ? { ...r, ...changements } : r)),
  };
}

// Écrit le libellé d'une relation (le petit texte sur la flèche).
// Un texte vide efface le libellé.
export function modifierLibelle(carte, id, libelle) {
  const propre = (libelle ?? "").trim();
  if (trouverRelation(carte, id)?.libelle === propre) return carte;
  return changerRelation(carte, id, { libelle: propre });
}

// Inverse le sens d'une relation : la pointe passe de l'autre côté.
export function inverserRelation(carte, id) {
  const relation = trouverRelation(carte, id);
  if (!relation) {
    throw new Error(`Aucune relation ne porte l'identifiant « ${id} ».`);
  }
  return changerRelation(carte, id, { origine: relation.destination, destination: relation.origine });
}

// Supprime une relation, sans toucher aux idées qu'elle reliait.
export function supprimerRelation(carte, id) {
  if (!trouverRelation(carte, id)) {
    throw new Error(`Aucune relation ne porte l'identifiant « ${id} ».`);
  }
  return {
    ...carte,
    modifieeLe: new Date().toISOString(),
    relations: carte.relations.filter((r) => r.id !== id),
  };
}

// ---------------------------------------------------------------------------
// Les réglages de la carte
// ---------------------------------------------------------------------------

// Les réglages d'une carte entière, avec leur valeur par défaut :
//   - espacement : distance entre les idées (0,5 = compact, 1 = normal, 2 = aéré) ;
//   - rangementAuto : réharmoniser toute la carte après chaque ajout ou suppression ;
//   - branchesAffinees : les branches deviennent plus fines en s'éloignant du centre.
export const REGLAGES_PAR_DEFAUT = { espacement: 1, rangementAuto: true, branchesAffinees: true };

// Les réglages d'une carte, complétés par les valeurs par défaut.
export function reglagesDe(carte) {
  return { ...REGLAGES_PAR_DEFAUT, ...nettoyerReglages(carte.reglages) };
}

// Ne garde que les réglages connus et valables (utile pour les fichiers importés).
export function nettoyerReglages(brut) {
  const propre = {};
  if (typeof brut?.espacement === "number" && Number.isFinite(brut.espacement)) {
    propre.espacement = Math.min(2, Math.max(0.5, brut.espacement));
  }
  if (typeof brut?.rangementAuto === "boolean") propre.rangementAuto = brut.rangementAuto;
  if (typeof brut?.branchesAffinees === "boolean") propre.branchesAffinees = brut.branchesAffinees;
  return propre;
}

// Change un réglage de la carte (sauf l'espacement : voir modifierEspacement
// dans disposition.js, qui réharmonise aussi la carte). Renvoie une nouvelle carte.
export function modifierReglage(carte, nom, valeur) {
  if (!(nom in REGLAGES_PAR_DEFAUT)) throw new Error(`« ${nom} » n'est pas un réglage de Mapam.`);
  if (reglagesDe(carte)[nom] === valeur) return carte;
  return {
    ...carte,
    modifieeLe: new Date().toISOString(),
    reglages: nettoyerReglages({ ...carte.reglages, [nom]: valeur }),
  };
}

// ---------------------------------------------------------------------------
// Couleur par branche
// ---------------------------------------------------------------------------

// La couleur avec laquelle une idée est dessinée. Une idée qui a sa propre couleur
// la garde. Sinon, elle prend la couleur de sa branche (celle de son idée parente),
// sauf si on lui a retiré cette option. L'idée centrale ne transmet pas sa couleur :
// chaque branche qui part du centre a la sienne. Renvoie une clé de COULEURS.
export function couleurAffichee(carte, idee) {
  if (idee.couleur) return idee.couleur;
  if (idee.parente === null || idee.suitBranche === false) return "defaut";
  const parente = trouverIdee(carte, idee.parente);
  if (!parente || parente.parente === null) return "defaut";
  return couleurAffichee(carte, parente);
}

// Vrai si l'idée prend la couleur de sa branche quand elle n'a pas de couleur à elle.
export function suitSaBranche(idee) {
  return idee.parente !== null && idee.suitBranche !== false;
}

// Donne ou retire à une idée l'option « prendre la couleur de sa branche ».
export function modifierSuitBranche(carte, id, suit) {
  const idee = trouverIdee(carte, id);
  if (!idee) throw new Error(`Aucune idée ne porte l'identifiant « ${id} ».`);
  if (suitSaBranche(idee) === suit || idee.parente === null) return carte;
  return changerIdee(carte, id, { suitBranche: suit ? undefined : false });
}

// ---------------------------------------------------------------------------
// Plier et déplier une descendance
// ---------------------------------------------------------------------------

// Plie (cache toute sa descendance) ou déplie une idée. Une idée sans idée enfant
// ne peut pas être pliée. Renvoie une nouvelle carte.
export function plierIdee(carte, id, pliee) {
  const idee = trouverIdee(carte, id);
  if (!idee) throw new Error(`Aucune idée ne porte l'identifiant « ${id} ».`);
  if (Boolean(idee.pliee) === pliee) return carte;
  if (pliee && ideesEnfants(carte, id).length === 0) return carte;
  return changerIdee(carte, id, { pliee: pliee ? true : undefined });
}

// Le nombre d'idées cachées sous une idée pliée (toute sa descendance).
export function nombreCachees(carte, id) {
  return idsDescendance(carte, id).size - 1;
}
