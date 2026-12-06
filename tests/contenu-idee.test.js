// Tests du contenu d'une idée : couleur et icône.

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  creerCarte,
  ideeCentrale,
  trouverIdee,
  modifierCouleur,
  modifierIcone,
  premierSymbole,
  COULEURS,
} from "../src/carte.js";

test("Mapam propose 8 couleurs pastel en plus du gris par défaut", () => {
  assert.equal(COULEURS.length, 9);
  assert.equal(COULEURS[0].cle, "defaut");
});

test("donner une couleur à une idée, puis revenir au gris", () => {
  const carte = creerCarte("Vacances");
  const id = ideeCentrale(carte).id;
  const rose = modifierCouleur(carte, id, "rose");
  assert.equal(trouverIdee(rose, id).couleur, "rose");
  assert.equal(trouverIdee(carte, id).couleur, undefined); // carte d'origine intacte
  assert.equal(trouverIdee(modifierCouleur(rose, id, "defaut"), id).couleur, undefined);
});

test("une couleur inconnue est refusée", () => {
  const carte = creerCarte();
  assert.throws(() => modifierCouleur(carte, ideeCentrale(carte).id, "fuchsia"));
});

test("redonner la même couleur ne crée pas de nouvelle carte (rien à annuler)", () => {
  const carte = creerCarte();
  assert.equal(modifierCouleur(carte, ideeCentrale(carte).id, "defaut"), carte);
});

test("ajouter, changer puis retirer une icône", () => {
  const carte = creerCarte("Vacances");
  const id = ideeCentrale(carte).id;
  const avec = modifierIcone(carte, id, "🍕");
  assert.equal(trouverIdee(avec, id).icone, "🍕");
  const changee = modifierIcone(avec, id, "⭐");
  assert.equal(trouverIdee(changee, id).icone, "⭐");
  assert.equal(trouverIdee(modifierIcone(changee, id, ""), id).icone, undefined);
});

test("une icône ne garde que le premier symbole, même un emoji composé", () => {
  assert.equal(premierSymbole("  👨‍👩‍👧 famille "), "👨‍👩‍👧");
  assert.equal(premierSymbole("❤️❤️"), "❤️");
  assert.equal(premierSymbole("   "), "");
});

// --- Note et lien web ---------------------------------------------------------

import { modifierNote, modifierLien, normaliserLien } from "../src/carte.js";

test("écrire, modifier puis effacer la note d'une idée", () => {
  const carte = creerCarte("Vacances");
  const id = ideeCentrale(carte).id;
  const avec = modifierNote(carte, id, "  Réserver avant mars.\nComparer les prix.  ");
  assert.equal(trouverIdee(avec, id).note, "Réserver avant mars.\nComparer les prix.");
  assert.equal(trouverIdee(modifierNote(avec, id, "   "), id).note, undefined);
});

test("une adresse sans « https:// » est complétée", () => {
  assert.equal(normaliserLien("exemple.fr/page"), "https://exemple.fr/page");
  assert.equal(normaliserLien("http://exemple.fr"), "http://exemple.fr/");
});

test("une adresse qui n'est pas une page web est refusée", () => {
  assert.equal(normaliserLien("javascript:alert(1)"), null);
  assert.equal(normaliserLien("pas une adresse"), null);
  assert.equal(normaliserLien("ftp://exemple.fr"), null);
  const carte = creerCarte();
  assert.throws(() => modifierLien(carte, ideeCentrale(carte).id, "javascript:alert(1)"));
});

test("attacher puis retirer un lien web", () => {
  const carte = creerCarte("Vacances");
  const id = ideeCentrale(carte).id;
  const avec = modifierLien(carte, id, "fr.wikipedia.org/wiki/Rome");
  assert.equal(trouverIdee(avec, id).lien, "https://fr.wikipedia.org/wiki/Rome");
  assert.equal(trouverIdee(modifierLien(avec, id, ""), id).lien, undefined);
});
