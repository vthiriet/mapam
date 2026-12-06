// Tests de la taille des idées, des réglages de la carte et de l'espacement.

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  creerCarte,
  ideeCentrale,
  ajouterIdeeEnfant,
  trouverIdee,
  modifierTexte,
  modifierIcone,
  largeurDe,
  rectangleDe,
  reglagesDe,
  modifierReglage,
} from "../src/carte.js";
import { formeDe } from "../src/geometrie.js";
import { modifierEspacement } from "../src/disposition.js";
import { versFichier, depuisFichier } from "../src/fichier.js";
import { epaisseurBranche } from "../src/affichage.js";

const idee = (texte, parente = "p") => ({ texte, parente, position: { x: 0, y: 0 } });

test("une idée courte est étroite, une idée plus longue est plus large", () => {
  assert.ok(largeurDe(idee("Oui")) < largeurDe(idee("Une idée un peu plus longue")));
  assert.equal(largeurDe(idee("Oui")), 96, "jamais plus étroite que le minimum");
});

test("un texte très long passe sur deux lignes, à la largeur maximale", () => {
  const forme = formeDe(idee("Un texte vraiment très long qui ne tiendra jamais sur une seule ligne d'idée"));
  assert.equal(forme.largeur, 240);
  assert.equal(forme.lignes.length, 2);
  assert.ok(forme.lignes[1].endsWith("…"), "la fin est coupée par « … »");
});

test("l'idée centrale est un peu plus large que les autres", () => {
  assert.ok(largeurDe(idee("Vacances", null)) > largeurDe(idee("Vacances")));
});

test("quand le texte s'allonge, une idée de droite garde son bord gauche, une idée de gauche son bord droit", () => {
  let carte = creerCarte("Centre");
  const centrale = ideeCentrale(carte);
  let r = ajouterIdeeEnfant(carte, centrale.id, "A");
  const droite = r.idee;
  r = ajouterIdeeEnfant(r.carte, centrale.id, "B");
  const gauche = r.idee;
  carte = r.carte;
  const bordDroitAvant = rectangleDe(trouverIdee(carte, gauche.id)).x + largeurDe(trouverIdee(carte, gauche.id));
  carte = modifierTexte(carte, droite.id, "Un texte bien plus long");
  carte = modifierTexte(carte, gauche.id, "Un texte bien plus long");
  assert.equal(trouverIdee(carte, droite.id).position.x, droite.position.x);
  const apres = trouverIdee(carte, gauche.id);
  assert.equal(apres.position.x + largeurDe(apres), bordDroitAvant);
  // Ajouter une icône élargit aussi l'idée.
  const avecIcone = trouverIdee(modifierIcone(carte, droite.id, "⭐"), droite.id);
  assert.ok(largeurDe(avecIcone) >= largeurDe(trouverIdee(carte, droite.id)));
});

test("les réglages ont des valeurs par défaut et sont gardés dans le fichier .mapam", () => {
  let carte = creerCarte();
  assert.deepEqual(reglagesDe(carte), { espacement: 1, rangementAuto: true, branchesAffinees: true });
  carte = modifierReglage(carte, "rangementAuto", false);
  carte = modifierReglage(carte, "branchesAffinees", false);
  const relue = depuisFichier(versFichier(carte));
  assert.equal(reglagesDe(relue).rangementAuto, false);
  assert.equal(reglagesDe(relue).branchesAffinees, false);
  assert.throws(() => modifierReglage(carte, "inconnu", 1));
});

test("un espacement plus grand éloigne les idées enfants de leur idée parente", () => {
  let carte = creerCarte();
  const centrale = ideeCentrale(carte);
  const r = ajouterIdeeEnfant(carte, centrale.id, "Idée");
  const normal = trouverIdee(modifierEspacement(r.carte, 1), r.idee.id).position.x;
  const aere = modifierEspacement(r.carte, 2);
  assert.ok(trouverIdee(aere, r.idee.id).position.x > normal);
  assert.equal(reglagesDe(aere).espacement, 2);
  const compact = modifierEspacement(r.carte, 0.1); // trop petit : ramené au minimum
  assert.equal(reglagesDe(compact).espacement, 0.5);
  assert.ok(trouverIdee(compact, r.idee.id).position.x < normal);
});

test("les branches s'affinent avec la profondeur, sauf si le réglage est désactivé", () => {
  assert.ok(epaisseurBranche(1, true) > epaisseurBranche(2, true));
  assert.ok(epaisseurBranche(2, true) > epaisseurBranche(3, true));
  assert.equal(epaisseurBranche(9, true), epaisseurBranche(4, true));
  assert.equal(epaisseurBranche(1, false), epaisseurBranche(4, false));
});
