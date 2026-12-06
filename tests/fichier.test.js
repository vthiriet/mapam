// Tests des fichiers .mapam (tâche 11).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  creerCarte,
  ideeCentrale,
  ajouterIdeeEnfant,
  ajouterRelation,
  modifierCouleur,
  modifierIcone,
  modifierNote,
  modifierLien,
} from "../src/carte.js";
import { versFichier, depuisFichier, nomDeFichier, carteAImporter, MESSAGES } from "../src/fichier.js";

// Une carte avec un peu de tout : idées, couleur, icône, note, lien, relation.
function carteComplete() {
  let carte = creerCarte("Vacances d'été");
  const centre = ideeCentrale(carte);
  const rome = ajouterIdeeEnfant(carte, centre.id, "Rome");
  carte = rome.carte;
  const budget = ajouterIdeeEnfant(carte, centre.id, "Budget");
  carte = budget.carte;
  carte = modifierCouleur(carte, rome.idee.id, "peche");
  carte = modifierIcone(carte, rome.idee.id, "📌");
  carte = modifierNote(carte, rome.idee.id, "Voir le Colisée");
  carte = modifierLien(carte, rome.idee.id, "fr.wikipedia.org/wiki/Rome");
  carte = ajouterRelation(carte, rome.idee.id, budget.idee.id, "coûte").carte;
  return carte;
}

test("exporter puis importer redonne la même carte", () => {
  const carte = carteComplete();
  assert.deepEqual(depuisFichier(versFichier(carte)), carte);
});

test("le nom de fichier vient du nom de la carte", () => {
  assert.equal(nomDeFichier(carteComplete()), "Vacances d'été.mapam");
  assert.equal(nomDeFichier(creerCarte("Projet : A/B ?")), "Projet - A-B -.mapam");
  assert.equal(nomDeFichier(creerCarte("   ")), "carte.mapam");
});

test("un fichier qui n'est pas du JSON est refusé avec un message clair", () => {
  assert.throws(() => depuisFichier("ceci n'est pas une carte"), { message: MESSAGES.illisible });
});

test("un fichier JSON étranger est refusé", () => {
  assert.throws(() => depuisFichier('{"nom": "autre chose"}'), { message: MESSAGES.etranger });
  assert.throws(() => depuisFichier("[1, 2, 3]"), { message: MESSAGES.etranger });
});

test("un fichier d'une version plus récente est refusé", () => {
  const texte = versFichier(carteComplete()).replace('"versionFormat": 1,', '"versionFormat": 99,');
  assert.throws(() => depuisFichier(texte), { message: MESSAGES.tropRecent });
});

test("une carte abîmée est refusée", () => {
  const carte = carteComplete();
  const abimer = (changer) => {
    const copie = structuredClone(carte);
    changer(copie);
    return versFichier(copie);
  };
  // Une idée sans texte
  assert.throws(() => depuisFichier(abimer((c) => delete c.idees[1].texte)), { message: MESSAGES.abime });
  // Deux idées centrales
  assert.throws(() => depuisFichier(abimer((c) => (c.idees[1].parente = null))), { message: MESSAGES.abime });
  // Une idée parente qui n'existe pas
  assert.throws(() => depuisFichier(abimer((c) => (c.idees[1].parente = "perdue"))), { message: MESSAGES.abime });
  // Une relation vers une idée absente
  assert.throws(() => depuisFichier(abimer((c) => (c.relations[0].destination = "perdue"))), { message: MESSAGES.abime });
  // Pas de liste d'idées
  assert.throws(() => depuisFichier(abimer((c) => delete c.idees)), { message: MESSAGES.abime });
});

test("un lien dangereux ou une couleur inconnue dans le fichier sont écartés", () => {
  const copie = structuredClone(carteComplete());
  copie.idees[1].lien = "javascript:alert(1)";
  copie.idees[1].couleur = "fluo";
  const lue = depuisFichier(versFichier(copie));
  assert.equal(lue.idees[1].lien, undefined);
  assert.equal(lue.idees[1].couleur, undefined);
  assert.equal(lue.idees[1].texte, "Rome");
});

test("importer une carte déjà présente en fait une copie", () => {
  const carte = carteComplete();
  assert.equal(carteAImporter(carte, () => false), carte);
  const copie = carteAImporter(carte, (id) => id === carte.id);
  assert.notEqual(copie.id, carte.id);
  assert.deepEqual(copie.idees, carte.idees);
  assert.deepEqual(copie.relations, carte.relations);
});
