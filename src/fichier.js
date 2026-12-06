// Les fichiers .mapam : sauvegarder une carte dans un fichier sur l'ordinateur,
// et la relire plus tard (ou sur un autre ordinateur).
//
// Un fichier .mapam est un simple texte au format JSON :
//   { "format": "mapam", "versionFormat": 1, "carte": { …la carte… } }
// Ce fichier ne touche ni à l'écran ni au navigateur : on peut le tester tout seul.

import { VERSION_FORMAT, COULEURS, premierSymbole, normaliserLien, nettoyerReglages } from "./carte.js";
import { DISPOSITIONS } from "./disposition.js";

export const EXTENSION = ".mapam";

// Les messages montrés à Valentin quand un fichier ne peut pas être importé.
export const MESSAGES = {
  illisible: "Ce fichier est abîmé : Mapam n'arrive pas à le lire.",
  etranger: "Ce fichier n'est pas une carte Mapam.",
  tropRecent: "Ce fichier vient d'une version plus récente de Mapam : cette version ne sait pas encore le lire.",
  abime: "Ce fichier .mapam est abîmé : la carte qu'il contient est incomplète.",
};

// Transforme une carte en contenu de fichier .mapam (texte JSON, lisible par un humain).
export function versFichier(carte) {
  return JSON.stringify({ format: "mapam", versionFormat: VERSION_FORMAT, carte }, null, 2) + "\n";
}

// Propose un nom de fichier à partir du nom de la carte : « Vacances.mapam ».
// Les caractères interdits dans un nom de fichier sont remplacés par « - ».
export function nomDeFichier(carte) {
  const centrale = carte.idees.find((i) => i.parente === null);
  const nom = (centrale?.texte ?? "")
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);
  return (nom || "carte") + EXTENSION;
}

const estTexte = (v) => typeof v === "string";
const estNombre = (v) => typeof v === "number" && Number.isFinite(v);

// Vérifie une idée lue dans un fichier et n'en garde que ce que Mapam connaît.
// Renvoie null si l'idée est abîmée.
function idee(brute) {
  if (!brute || !estTexte(brute.id) || !estTexte(brute.texte)) return null;
  if (brute.parente !== null && !estTexte(brute.parente)) return null;
  if (!estNombre(brute.position?.x) || !estNombre(brute.position?.y)) return null;
  const propre = {
    id: brute.id,
    texte: brute.texte,
    parente: brute.parente,
    position: { x: brute.position.x, y: brute.position.y },
  };
  // Les détails facultatifs sont gardés seulement s'ils sont valables.
  // (Un lien qui n'est pas une page web, par exemple « javascript:… », est écarté.)
  if (COULEURS.some((c) => c.cle === brute.couleur) && brute.couleur !== "defaut") propre.couleur = brute.couleur;
  if (estTexte(brute.icone) && premierSymbole(brute.icone)) propre.icone = premierSymbole(brute.icone);
  if (estTexte(brute.note) && brute.note.trim()) propre.note = brute.note;
  if (estTexte(brute.lien) && normaliserLien(brute.lien)) propre.lien = normaliserLien(brute.lien);
  if (DISPOSITIONS.includes(brute.disposition)) propre.disposition = brute.disposition;
  if (brute.pliee === true) propre.pliee = true;
  if (brute.axe === "h" || brute.axe === "v") propre.axe = brute.axe;
  if (brute.suitBranche === false) propre.suitBranche = false;
  return propre;
}

// Lit le contenu d'un fichier .mapam et renvoie la carte qu'il contient.
// Si le fichier ne convient pas, lance une erreur avec un message clair (voir MESSAGES).
export function depuisFichier(texte) {
  let contenu;
  try {
    contenu = JSON.parse(texte);
  } catch {
    throw new Error(MESSAGES.illisible);
  }
  if (contenu?.format !== "mapam" || typeof contenu.carte !== "object") {
    throw new Error(MESSAGES.etranger);
  }
  if (!Number.isInteger(contenu.versionFormat) || contenu.versionFormat > VERSION_FORMAT) {
    throw new Error(MESSAGES.tropRecent);
  }

  const brute = contenu.carte;
  if (!estTexte(brute?.id) || !Array.isArray(brute.idees) || !Array.isArray(brute.relations)) {
    throw new Error(MESSAGES.abime);
  }
  const idees = brute.idees.map(idee);
  if (idees.includes(null)) throw new Error(MESSAGES.abime);

  // Une seule idée centrale, des identifiants uniques, et chaque idée parente existe.
  const ids = new Set(idees.map((i) => i.id));
  const centrales = idees.filter((i) => i.parente === null);
  if (ids.size !== idees.length || centrales.length !== 1 || idees.some((i) => i.parente !== null && !ids.has(i.parente))) {
    throw new Error(MESSAGES.abime);
  }

  // Les relations : elles relient deux idées différentes qui existent.
  const relations = brute.relations.map((r) => {
    const valable =
      estTexte(r?.id) && ids.has(r.origine) && ids.has(r.destination) && r.origine !== r.destination;
    if (!valable) throw new Error(MESSAGES.abime);
    return { id: r.id, origine: r.origine, destination: r.destination, libelle: estTexte(r.libelle) ? r.libelle : "" };
  });

  const carte = {
    id: brute.id,
    versionFormat: VERSION_FORMAT,
    modifieeLe: estTexte(brute.modifieeLe) ? brute.modifieeLe : new Date().toISOString(),
    idees,
    relations,
  };
  const reglages = nettoyerReglages(brute.reglages);
  if (Object.keys(reglages).length > 0) carte.reglages = reglages;
  return carte;
}

// Prépare une carte importée pour la bibliothèque. Si une carte porte déjà le même
// identifiant (par exemple, on réimporte une carte qu'on a encore), on garde les
// deux : la carte importée devient une copie, avec un nouvel identifiant.
export function carteAImporter(carte, existeDeja) {
  if (!existeDeja(carte.id)) return carte;
  return { ...carte, id: crypto.randomUUID(), modifieeLe: new Date().toISOString() };
}
