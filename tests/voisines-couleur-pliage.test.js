// Tests : monter / descendre une idée, couleur par branche, plier / déplier.

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  creerCarte,
  ideeCentrale,
  ajouterIdeeEnfant,
  trouverIdee,
  modifierCouleur,
  couleurAffichee,
  modifierSuitBranche,
  plierIdee,
  idsCachees,
  nombreCachees,
  deplacerIdee,
  centreDe,
} from "../src/carte.js";
import { deplacerParmiVoisines, harmoniser, modifierDisposition } from "../src/disposition.js";
import { versFichier, depuisFichier } from "../src/fichier.js";

function avecEnfants(carte, idParente, textes) {
  const ids = [];
  for (const texte of textes) {
    const r = ajouterIdeeEnfant(carte, idParente, texte);
    carte = r.carte;
    ids.push(r.idee.id);
  }
  return { carte, ids };
}

// Les textes des idées enfants de « id », de haut en bas.
function ordre(carte, id) {
  return carte.idees
    .filter((i) => i.parente === id)
    .sort((a, b) => a.position.y - b.position.y)
    .map((i) => i.texte);
}

test("monter et descendre une idée parmi ses voisines en colonne", () => {
  let carte = creerCarte();
  const centrale = ideeCentrale(carte);
  let r = avecEnfants(carte, centrale.id, ["Italie"]);
  const italie = r.ids[0];
  r = avecEnfants(r.carte, italie, ["Rome", "Florence", "Venise"]);
  carte = harmoniser(r.carte, italie);
  const [rome, , venise] = r.ids;
  assert.deepEqual(ordre(carte, italie), ["Rome", "Florence", "Venise"]);
  carte = deplacerParmiVoisines(carte, venise, -1);
  assert.deepEqual(ordre(carte, italie), ["Rome", "Venise", "Florence"]);
  carte = deplacerParmiVoisines(carte, rome, 1);
  assert.deepEqual(ordre(carte, italie), ["Venise", "Rome", "Florence"]);
  // Tout en haut, monter ne change rien.
  assert.equal(deplacerParmiVoisines(carte, venise, -1), carte);
});

test("monter une idée autour de l'idée centrale la garde de son côté", () => {
  let carte = creerCarte();
  const centrale = ideeCentrale(carte);
  const r = avecEnfants(carte, centrale.id, ["A", "B", "C", "D", "E", "F"]);
  carte = harmoniser(r.carte, centrale.id);
  const cx = centreDe(ideeCentrale(carte)).x;
  const aDroite = (c) =>
    r.ids.filter((id) => trouverIdee(c, id).axe === "h" && centreDe(trouverIdee(c, id)).x > cx).sort();
  const avant = aDroite(carte);
  assert.equal(avant.length, 2);
  const enBas = avant.map((id) => trouverIdee(carte, id)).sort((a, b) => b.position.y - a.position.y)[0];
  const apres = deplacerParmiVoisines(carte, enBas.id, -1);
  assert.deepEqual(aDroite(apres), avant);
  assert.ok(trouverIdee(apres, enBas.id).position.y < enBas.position.y, "elle est montée");
});

test("une idée sans couleur prend la couleur de sa branche, sauf si on retire l'option", () => {
  let carte = creerCarte();
  const centrale = ideeCentrale(carte);
  let r = avecEnfants(carte, centrale.id, ["Italie"]);
  const italie = r.ids[0];
  r = avecEnfants(r.carte, italie, ["Rome"]);
  const rome = r.ids[0];
  r = avecEnfants(r.carte, rome, ["Colisée"]);
  const colisee = r.ids[0];
  carte = modifierCouleur(r.carte, italie, "vert");
  assert.equal(couleurAffichee(carte, trouverIdee(carte, rome)), "vert");
  assert.equal(couleurAffichee(carte, trouverIdee(carte, colisee)), "vert");
  // Une couleur à soi passe avant, et se transmet à sa propre descendance.
  carte = modifierCouleur(carte, rome, "rose");
  assert.equal(couleurAffichee(carte, trouverIdee(carte, colisee)), "rose");
  // Sans l'option, l'idée reste grise.
  carte = modifierSuitBranche(carte, colisee, false);
  assert.equal(couleurAffichee(carte, trouverIdee(carte, colisee)), "defaut");
  assert.equal(depuisFichier(versFichier(carte)).idees.find((i) => i.id === colisee).suitBranche, false);
  // La couleur de l'idée centrale ne se transmet pas.
  const c2 = modifierCouleur(r.carte, centrale.id, "jaune");
  assert.equal(couleurAffichee(c2, trouverIdee(c2, italie)), "defaut");
});

test("plier cache toute la descendance, déplier la montre à nouveau", () => {
  let carte = creerCarte();
  const centrale = ideeCentrale(carte);
  let r = avecEnfants(carte, centrale.id, ["Italie"]);
  const italie = r.ids[0];
  r = avecEnfants(r.carte, italie, ["Rome", "Florence"]);
  const [rome] = r.ids;
  r = avecEnfants(r.carte, rome, ["Colisée"]);
  carte = plierIdee(r.carte, italie, true);
  assert.equal(nombreCachees(carte, italie), 3);
  assert.equal(idsCachees(carte).size, 3);
  assert.ok(!idsCachees(carte).has(italie), "l'idée pliée reste visible");
  assert.equal(depuisFichier(versFichier(carte)).idees.find((i) => i.id === italie).pliee, true);
  carte = plierIdee(carte, italie, false);
  assert.equal(idsCachees(carte).size, 0);
  // Une idée sans enfant ne se plie pas.
  assert.equal(plierIdee(carte, r.ids[0], true), carte);
});

test("une idée pliée emmène ses idées cachées quand on la déplace ou qu'on réharmonise", () => {
  let carte = creerCarte();
  const centrale = ideeCentrale(carte);
  let r = avecEnfants(carte, centrale.id, ["Italie", "Japon"]);
  const [italie] = r.ids;
  r = avecEnfants(r.carte, italie, ["Rome"]);
  const rome = r.ids[0];
  carte = plierIdee(r.carte, italie, true);
  const ecart = (c) => trouverIdee(c, rome).position.x - trouverIdee(c, italie).position.x;
  const avant = ecart(carte);
  carte = deplacerIdee(carte, italie, { x: 900, y: 500 });
  assert.equal(ecart(carte), avant);
  carte = modifierDisposition(carte, centrale.id, "cote");
  assert.equal(ecart(carte), avant);
});
